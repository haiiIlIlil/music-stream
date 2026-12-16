import { firebaseConfig } from "./firebase-config.js";

import {
    initializeApp,
    getApps,
    getApp
} from "https://www.gstatic.com/firebasejs/12.19.0/firebase-app.js";

import {
    getAuth,
    onAuthStateChanged,
    signOut
} from "https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js";

import {
    getFirestore,
    collection,
    getDocs,
    doc,
    getDoc
} from "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";


const app = getApps().length
    ? getApp()
    : initializeApp(firebaseConfig);

const auth = getAuth(app);
const db = getFirestore(app);


const adminName = document.getElementById("adminName");

const totalUsers = document.getElementById("totalUsers");
const totalAdmins = document.getElementById("totalAdmins");
const totalNormalUsers = document.getElementById("totalNormalUsers");

const usersTable = document.getElementById("usersTable");
const searchUser = document.getElementById("searchUser");
const userCount = document.getElementById("userCount");

const logoutBtn = document.getElementById("logoutBtn");
const refreshBtn = document.getElementById("refreshUsers");
const adminMessage = document.getElementById("adminMessage");

let currentUser = null;
let usersCache = [];


function showMessage(message, isError = false) {
    adminMessage.textContent = message;
    adminMessage.style.color = isError
        ? "#ff7777"
        : "#a970ff";
}


async function checkAdmin(user) {
    const userRef = doc(db, "users", user.uid);
    const userSnap = await getDoc(userRef);

    if (!userSnap.exists()) {
        return false;
    }

    const data = userSnap.data();

    return String(data.role || "").toLowerCase() === "admin";
}


async function loadUsers() {
    usersTable.innerHTML = `
        <tr>
            <td colspan="5" class="loading-cell">
                Đang tải dữ liệu...
            </td>
        </tr>
    `;

    showMessage("");

    try {
        const snapshot = await getDocs(
            collection(db, "users")
        );

        usersCache = snapshot.docs.map(item => ({
            uid: item.id,
            ...item.data()
        }));

        updateStatistics();
        renderUsers(usersCache);

        showMessage("Đã tải dữ liệu người dùng thành công.");

    } catch (error) {
        console.error("Lỗi tải người dùng:", error);

        usersTable.innerHTML = `
            <tr>
                <td colspan="5" class="empty-cell">
                    Không thể tải dữ liệu. Hãy kiểm tra Firestore Rules.
                </td>
            </tr>
        `;

        showMessage(
            "Lỗi tải dữ liệu: " + error.message,
            true
        );
    }
}


function updateStatistics() {
    const total = usersCache.length;

    const admins = usersCache.filter(user =>
        String(user.role || "").toLowerCase() === "admin"
    ).length;

    const normalUsers = total - admins;

    totalUsers.textContent = total;
    totalAdmins.textContent = admins;
    totalNormalUsers.textContent = normalUsers;

    userCount.textContent = total;
}

function formatDate(value) {
    if (!value) return "Chưa xác định";

    try {
        let date;

        if (typeof value.toDate === "function") {
            date = value.toDate();
        } else {
            date = new Date(value);
        }

        if (isNaN(date.getTime())) {
            return "Chưa xác định";
        }

        return date.toLocaleDateString("vi-VN", {
            day: "2-digit",
            month: "2-digit",
            year: "numeric"
        });
    } catch {
        return "Chưa xác định";
    }
}

function renderUsers(users) {
    usersTable.innerHTML = "";

    if (users.length === 0) {
        usersTable.innerHTML = `
            <tr>
                <td colspan="5" class="empty-cell">
                    Không tìm thấy người dùng.
                </td>
            </tr>
        `;
        return;
    }

    users.forEach(user => {
        const row = document.createElement("tr");

        const username =
            user.username ||
            user.displayName ||
            "Người dùng";

        const email = user.email || "Chưa cập nhật";

        const avatar = user.avatar || user.photoURL || "";

        const role = String(
            user.role || "user"
        ).toLowerCase();

        const isAdmin = role === "admin";

        // User
        const userCell = document.createElement("td");

        const userInfo = document.createElement("div");
        userInfo.className = "user-cell";

        const avatarBox = document.createElement("div");
        avatarBox.className = "user-avatar";

        if (avatar) {
            const img = document.createElement("img");
            img.src = avatar;
            img.alt = "Avatar";

            img.onerror = () => {
                avatarBox.innerHTML = '<i class="fas fa-user"></i>';
            };

            avatarBox.appendChild(img);
        } else {
            avatarBox.innerHTML = '<i class="fas fa-user"></i>';
        }

        const name = document.createElement("span");
        name.className = "user-name";
        name.textContent = username;

        userInfo.append(avatarBox, name);
        userCell.appendChild(userInfo);

        // Email
        const emailCell = document.createElement("td");
        emailCell.textContent = email;

        // UID
        const uidCell = document.createElement("td");
        uidCell.textContent = user.uid;
        uidCell.title = user.uid;

        // Role
        const roleCell = document.createElement("td");

        const badge = document.createElement("span");

        badge.className = isAdmin
            ? "role-badge role-admin"
            : "role-badge role-user";

        badge.textContent = isAdmin
            ? "ADMIN"
            : "USER";

        roleCell.appendChild(badge);

        const dateCell = document.createElement("td");
        dateCell.textContent = formatDate(
            user.created_at || user.createdAt
        );

        row.append(
            userCell,
            emailCell,
            uidCell,
            roleCell,
            dateCell
        );

        usersTable.appendChild(row);
    });
}


searchUser.addEventListener("input", () => {
    const keyword = searchUser.value
        .trim()
        .toLowerCase();

    const filteredUsers = usersCache.filter(user => {
        const username = (
            user.username ||
            user.displayName ||
            ""
        ).toLowerCase();

        const email = (
            user.email || ""
        ).toLowerCase();

        const uid = (
            user.uid || ""
        ).toLowerCase();

        return (
            username.includes(keyword) ||
            email.includes(keyword) ||
            uid.includes(keyword)
        );
    });

    renderUsers(filteredUsers);
});


refreshBtn.addEventListener("click", async () => {
    refreshBtn.disabled = true;

    try {
        await loadUsers();
    } finally {
        refreshBtn.disabled = false;
    }
});

logoutBtn.addEventListener("click", async () => {
    const confirmed = confirm(
        "Bạn có chắc chắn muốn đăng xuất?"
    );

    if (!confirmed) return;

    try {
        await signOut(auth);
        window.location.href = "login.html";
    } catch (error) {
        console.error(error);
        showMessage(
            "Không thể đăng xuất: " + error.message,
            true
        );
    }
});


onAuthStateChanged(auth, async (user) => {
    if (!user) {
        window.location.href = "login.html";
        return;
    }

    currentUser = user;

    try {
        const isAdmin = await checkAdmin(user);

        if (!isAdmin) {
            alert("Bạn không có quyền truy cập Admin!");
            window.location.href = "index.html";
            return;
        }

        adminName.textContent =
            user.displayName ||
            user.email?.split("@")[0] ||
            "Admin";

        await loadUsers();

    } catch (error) {
        console.error("Lỗi xác thực Admin:", error);

        showMessage(
            "Không thể xác thực quyền Admin: " + error.message,
            true
        );
    }
});
