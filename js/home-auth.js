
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
    doc,
    getDoc,
    setDoc
} from "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";

const app = getApps().length
    ? getApp()
    : initializeApp(firebaseConfig);

const authFirebase = getAuth(app);
const db = getFirestore(app);

const authButtons = document.getElementById("authButtons");
const userMenu = document.getElementById("userMenu");
const usernameElement = document.getElementById("username");
const logoutBtn = document.getElementById("logoutBtn");
const adminNavLink = document.getElementById("adminNavLink");

function getLikesKey(uid) {
    return `likedSongs_${uid}`;
}

function getLikedSongs(uid) {
    try {
        return JSON.parse(localStorage.getItem(getLikesKey(uid))) || [];
    } catch {
        return [];
    }
}

window.auth = {
    currentUser: null,

    isAuthenticated() {
        return !!this.currentUser;
    },

    getCurrentUser() {
        return this.currentUser;
    },

    getLikedSongIds() {
        return this.currentUser?.likedSongs || [];
    },

    isLiked(songId) {
        if (!this.currentUser) return false;

        return this.currentUser.likedSongs.includes(
            String(songId)
        );
    },

    toggleLike(songId) {
        if (!this.currentUser) {
            alert("Vui lòng đăng nhập để thích bài hát.");
            return false;
        }

        const user = this.currentUser;
        const id = String(songId);
        const likes = [...user.likedSongs];

        const index = likes.indexOf(id);
        let isLiked;

        if (index === -1) {
            likes.push(id);
            isLiked = true;
        } else {
            likes.splice(index, 1);
            isLiked = false;
        }

        user.likedSongs = likes;

        setDoc(
            doc(db, "users", user.uid),
            { likedSongs: likes },
            { merge: true }
        ).catch((error) => {
            console.error("Lỗi lưu bài hát yêu thích:", error);
            alert("Không thể lưu lượt thích lên Firestore.");

            user.likedSongs = isLiked
                ? likes.filter(song => song !== id)
                : [...likes, id];

            window.dispatchEvent(
                new Event("firebase-likes-updated")
            );
        });

        window.dispatchEvent(
            new Event("firebase-likes-updated")
        );

        return isLiked;
    }
};


onAuthStateChanged(authFirebase, async (user) => {
    if (user) {
        let username = user.displayName || user.email || "Người dùng";
        let likedSongs = [];
        let isAdmin = false;

        try {
            const userDoc = await getDoc(
                doc(db, "users", user.uid)
            );

            if (userDoc.exists()) {
                const data = userDoc.data();

                username = data.username || username;

                likedSongs = Array.isArray(data.likedSongs)
                    ? data.likedSongs.map(String)
                    : [];

                isAdmin = data.role === "admin";
            }
        } catch (error) {
            console.error("Không thể tải hồ sơ:", error);
        }

        window.auth.currentUser = {
            uid: user.uid,
            email: user.email,
            username,
            likedSongs,
            role: isAdmin ? "admin" : "user"
        };

        if (authButtons) authButtons.hidden = true;
        if (userMenu) userMenu.hidden = false;

        if (usernameElement) {
            usernameElement.textContent = username;
        }

        if (adminNavLink) {
            adminNavLink.hidden = !isAdmin;
        }

    } else {
        window.auth.currentUser = null;

        if (authButtons) authButtons.hidden = false;
        if (userMenu) userMenu.hidden = true;

        if (adminNavLink) {
            adminNavLink.hidden = true;
        }
    }

    window.dispatchEvent(new Event("firebase-auth-ready"));
});


if (logoutBtn) {
    logoutBtn.addEventListener("click", async (event) => {
        event.preventDefault();

        try {
            await signOut(authFirebase);
            window.location.href = "login.html";
        } catch (error) {
            console.error("Lỗi đăng xuất:", error);
            alert("Đăng xuất thất bại. Vui lòng thử lại.");
        }
    });
}
