import { firebaseConfig } from "./firebase-config.js";

import {
    initializeApp,
    getApps,
    getApp
} from "https://www.gstatic.com/firebasejs/12.19.0/firebase-app.js";

import {
    getAuth,
    onAuthStateChanged,
    signOut,
    updateProfile,
    deleteUser
} from "https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js";

import {
    getFirestore,
    doc,
    getDoc,
    setDoc,
    deleteDoc,
    collection,
    getDocs,
    query,
    where,
    writeBatch
} from "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";

const app = getApps().length
    ? getApp()
    : initializeApp(firebaseConfig);

const auth = getAuth(app);
const db = getFirestore(app);

const CLOUD_NAME = "mkcpt6qy";
const UPLOAD_PRESET = "music_stream";

let currentUser = null;
let profileUid = null;
let isFollowing = false;

let selectedAvatarFile = null;
let previewAvatarUrl = null;

const DEFAULT_AVATAR =
    "https://placehold.co/200x200/png?text=Avatar";

const profileAvatar = document.getElementById("profileAvatar");
const profileName = document.getElementById("profileName");
const profileEmail = document.getElementById("profileEmail");

const infoName = document.getElementById("infoName");
const infoEmail = document.getElementById("infoEmail");
const infoUid = document.getElementById("infoUid");
const infoDate = document.getElementById("infoDate");

const likedCount = document.getElementById("likedCount");
const createdSongsCount = document.getElementById("createdSongsCount");
const followersCount = document.getElementById("followersCount");
const followingCount = document.getElementById("followingCount");

const editCard = document.getElementById("editCard");
const editName = document.getElementById("editName");
const editAvatar = document.getElementById("editAvatar");

const editProfileBtn = document.getElementById("editProfileBtn");
const cancelEditBtn = document.getElementById("cancelEditBtn");
const saveProfileBtn = document.getElementById("saveProfileBtn");

const followActions = document.getElementById("followActions");
const followBtn = document.getElementById("followBtn");

const deleteAccountBtn = document.getElementById("deleteAccountBtn");
const logoutBtn = document.getElementById("logoutBtn");
const logoutProfileBtn = document.getElementById("logoutProfileBtn");

const profileMessage = document.getElementById("profileMessage");
const avatarInput = document.getElementById("avatarInput");
const avatarEditLabel = document.querySelector(".avatar-edit");

function getProfileUid(user) {
    const params = new URLSearchParams(window.location.search);

    return params.get("uid") || user.uid;
}

function showMessage(message) {
    if (profileMessage) {
        profileMessage.textContent = message;
    }
}

function setDefaultAvatar() {
    if (!profileAvatar) return;

    profileAvatar.onerror = null;
    profileAvatar.src = DEFAULT_AVATAR;
}

function releasePreview() {
    if (previewAvatarUrl) {
        URL.revokeObjectURL(previewAvatarUrl);
        previewAvatarUrl = null;
    }
}

async function uploadAvatarToCloudinary(file) {
    const url =
        `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/upload`;

    const formData = new FormData();

    formData.append("file", file);
    formData.append("upload_preset", UPLOAD_PRESET);

    const response = await fetch(url, {
        method: "POST",
        body: formData
    });

    const result = await response.json();

    if (!response.ok) {
        throw new Error(
            result.error?.message || "Không thể upload ảnh lên Cloudinary."
        );
    }

    return result.secure_url;
}

async function loadCreatedSongs(uid, isOwnProfile) {
    try {
        const conditions = [
            where("source", "==", "community"),
            where("ownerUid", "==", uid)
        ];

        if (!isOwnProfile) {
            conditions.push(where("status", "==", "approved"));
        }

        const songsQuery = query(
            collection(db, "songs"),
            ...conditions
        );

        const snapshot = await getDocs(songsQuery);

        if (createdSongsCount) {
            createdSongsCount.textContent = snapshot.size;
        }

    } catch (error) {
        console.error("Lỗi tải số bài hát:", error);

        if (createdSongsCount) {
            createdSongsCount.textContent = "—";
        }
    }
}

async function loadProfile(user) {
    currentUser = user;
    profileUid = getProfileUid(user);

    try {
        const userRef = doc(db, "users", profileUid);
        const userSnap = await getDoc(userRef);

        if (!userSnap.exists()) {
            showMessage("Không tìm thấy hồ sơ người dùng.");
            return;
        }

        const data = userSnap.data();
        const isOwnProfile = currentUser.uid === profileUid;

        const username =
            data.username ||
            user.displayName ||
            "Người dùng";

        const avatar =
            data.avatar ||
            (isOwnProfile ? user.photoURL : null) ||
            DEFAULT_AVATAR;

        profileName.textContent = username;

        profileAvatar.onerror = setDefaultAvatar;
        profileAvatar.src = avatar;

        infoName.textContent = username;
        infoUid.textContent = profileUid;

        if (isOwnProfile) {
            profileEmail.textContent = user.email || "Chưa có email";
            infoEmail.textContent = user.email || "Chưa có email";

            const createdAt = user.metadata.creationTime;

            infoDate.textContent = createdAt
                ? new Date(createdAt).toLocaleDateString("vi-VN")
                : "Không xác định";

        } else {
            profileEmail.textContent = "Thành viên MusicStream";
            infoEmail.textContent = "Thông tin riêng tư";
            infoDate.textContent = "Không công khai";
        }

        if (editName) editName.value = username;
        if (editAvatar) editAvatar.value = data.avatar || "";
        if (editProfileBtn) editProfileBtn.hidden = !isOwnProfile;
        if (deleteAccountBtn) deleteAccountBtn.hidden = !isOwnProfile;
        if (followActions) followActions.hidden = isOwnProfile;

        if (avatarEditLabel) {
            avatarEditLabel.hidden = !isOwnProfile;
        }

        if (avatarInput) {
            avatarInput.disabled = !isOwnProfile;
        }

        const likes = Array.isArray(data.likedSongs)
            ? data.likedSongs
            : [];

        if (likedCount) {
            likedCount.textContent = likes.length;
        }

        await loadCreatedSongs(profileUid, isOwnProfile);

        await loadFollowStats(profileUid);

        if (!isOwnProfile) {
            await checkFollowing();
        }

    } catch (error) {
        console.error("Lỗi tải hồ sơ:", error);
        showMessage("Không thể tải thông tin hồ sơ.");
    }
}

async function loadFollowStats(uid) {
    try {
        const followersRef = collection(
            db, "users", uid, "followers"
        );

        const followingRef = collection(
            db, "users", uid, "following"
        );

        const [followersSnap, followingSnap] = await Promise.all([
            getDocs(followersRef),
            getDocs(followingRef)
        ]);

        followersCount.textContent = followersSnap.size;
        followingCount.textContent = followingSnap.size;

    } catch (error) {
        console.error("Lỗi tải thống kê Follow:", error);

        followersCount.textContent = "0";
        followingCount.textContent = "0";
    }
}

async function checkFollowing() {
    if (!currentUser || !profileUid) return;

    if (currentUser.uid === profileUid) {
        followActions.hidden = true;
        return;
    }

    try {
        const followRef = doc(
            db,
            "users",
            currentUser.uid,
            "following",
            profileUid
        );

        const followSnap = await getDoc(followRef);

        isFollowing = followSnap.exists();

        followBtn.innerHTML = isFollowing
            ? '<i class="fas fa-user-check"></i> Following'
            : '<i class="fas fa-user-plus"></i> Follow';

        followBtn.classList.toggle("following", isFollowing);

    } catch (error) {
        console.error("Lỗi kiểm tra Follow:", error);
    }
}

if (followBtn) {
    followBtn.addEventListener("click", async () => {
        if (!currentUser || !profileUid) return;
        if (currentUser.uid === profileUid) return;

        followBtn.disabled = true;

        try {
            const myFollowingRef = doc(
                db,
                "users",
                currentUser.uid,
                "following",
                profileUid
            );

            const theirFollowersRef = doc(
                db,
                "users",
                profileUid,
                "followers",
                currentUser.uid
            );

            const batch = writeBatch(db);

            if (isFollowing) {
                batch.delete(myFollowingRef);
                batch.delete(theirFollowersRef);
            } else {
                batch.set(myFollowingRef, {
                    createdAt: new Date()
                });

                batch.set(theirFollowersRef, {
                    createdAt: new Date()
                });
            }

            await batch.commit();

            isFollowing = !isFollowing;

            await checkFollowing();
            await loadFollowStats(profileUid);

        } catch (error) {
            console.error("Lỗi Follow:", error);
            alert("Không thể cập nhật Follow. Vui lòng thử lại.");

        } finally {
            followBtn.disabled = false;
        }
    });
}

if (editProfileBtn) {
    editProfileBtn.addEventListener("click", () => {
        editCard.hidden = !editCard.hidden;
        showMessage("");
    });
}

if (avatarInput) {
    avatarInput.addEventListener("change", (event) => {
        const file = event.target.files[0];

        if (!file) return;

        if (!file.type.startsWith("image/")) {
            alert("Vui lòng chọn file ảnh.");
            avatarInput.value = "";
            return;
        }

        if (file.size > 2 * 1024 * 1024) {
            alert("Ảnh không được vượt quá 2MB.");
            avatarInput.value = "";
            return;
        }

        selectedAvatarFile = file;

        releasePreview();

        previewAvatarUrl = URL.createObjectURL(file);

        profileAvatar.onerror = null;
        profileAvatar.src = previewAvatarUrl;

        showMessage("Đã chọn ảnh. Nhấn Lưu thay đổi để cập nhật.");
    });
}

if (cancelEditBtn) {
    cancelEditBtn.addEventListener("click", () => {
        editCard.hidden = true;

        selectedAvatarFile = null;
        releasePreview();

        if (avatarInput) avatarInput.value = "";

        showMessage("");

        loadProfile(currentUser);
    });
}

if (saveProfileBtn) {
    saveProfileBtn.addEventListener("click", async () => {
        if (!currentUser) return;

        const username = editName.value.trim();
        const avatar = editAvatar.value.trim();

        if (!username) {
            showMessage("Tên người dùng không được để trống.");
            return;
        }

        if (username.length > 30) {
            showMessage("Tên người dùng không được dài quá 30 ký tự.");
            return;
        }

        if (avatar && !/^https?:\/\//i.test(avatar)) {
            showMessage("Đường dẫn ảnh không hợp lệ.");
            return;
        }

        saveProfileBtn.disabled = true;
        saveProfileBtn.textContent = "Đang lưu...";

        try {
            let avatarUrl = avatar;

            if (selectedAvatarFile) {
                showMessage("Đang tải ảnh lên...");

                avatarUrl = await uploadAvatarToCloudinary(
                    selectedAvatarFile
                );
            }

            if (!avatarUrl) {
                avatarUrl = DEFAULT_AVATAR;
            }

            await updateProfile(currentUser, {
                displayName: username,
                photoURL: avatarUrl
            });

            await setDoc(
                doc(db, "users", currentUser.uid),
                {
                    username: username,
                    avatar: avatarUrl
                },
                {
                    merge: true
                }
            );

            selectedAvatarFile = null;
            releasePreview();

            if (avatarInput) avatarInput.value = "";

            editCard.hidden = true;

            showMessage("Cập nhật hồ sơ thành công!");

            await loadProfile(currentUser);

        } catch (error) {
            console.error("Lỗi cập nhật hồ sơ:", error);

            showMessage("Cập nhật thất bại: " + error.message);

        } finally {
            saveProfileBtn.disabled = false;
            saveProfileBtn.textContent = "Lưu thay đổi";
        }
    });
}


if (deleteAccountBtn) {
    deleteAccountBtn.addEventListener("click", async () => {
        if (!currentUser) return;

        const confirmed = confirm(
            "Bạn có chắc chắn muốn xóa tài khoản MusicStream?"
        );

        if (!confirmed) return;

        const secondConfirm = prompt(
            'Nhập "DELETE" để xác nhận:'
        );

        if (secondConfirm !== "DELETE") {
            alert("Đã hủy thao tác.");
            return;
        }

        deleteAccountBtn.disabled = true;

        try {
            await deleteDoc(doc(db, "users", currentUser.uid));

            await deleteUser(currentUser);

            alert("Tài khoản đã được xóa.");
            window.location.href = "login.html";

        } catch (error) {
            console.error("Lỗi xóa tài khoản:", error);

            if (error.code === "auth/requires-recent-login") {
                alert("Bạn cần đăng nhập lại trước khi xóa tài khoản.");
            } else {
                alert("Không thể xóa tài khoản: " + error.message);
            }

            deleteAccountBtn.disabled = false;
        }
    });
}


async function logout(event) {
    event.preventDefault();

    try {
        await signOut(auth);
        window.location.href = "login.html";

    } catch (error) {
        console.error("Lỗi đăng xuất:", error);
        alert("Đăng xuất thất bại.");
    }
}

if (logoutBtn) {
    logoutBtn.addEventListener("click", logout);
}

if (logoutProfileBtn) {
    logoutProfileBtn.addEventListener("click", logout);
}

onAuthStateChanged(auth, async (user) => {
    if (user) {
        await loadProfile(user);
    } else {
        window.location.href = "login.html";
    }
});
