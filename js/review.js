
import { firebaseConfig } from "./firebase-config.js";

import {
    initializeApp,
    getApps,
    getApp
} from "https://www.gstatic.com/firebasejs/12.19.0/firebase-app.js";

import {
    getAuth,
    onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js";

import {
    getFirestore,
    collection,
    addDoc,
    query,
    orderBy,
    serverTimestamp,
    deleteDoc,
    doc,
    setDoc,
    onSnapshot
} from "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";

const app = getApps().length
    ? getApp()
    : initializeApp(firebaseConfig);

const auth = getAuth(app);
const db = getFirestore(app);

const DEFAULT_AVATAR =
    "https://placehold.co/200x200/png?text=Avatar";

const commentsList = document.getElementById("commentsList");
const commentInput = document.getElementById("commentInput");
const submitBtn = document.getElementById("submitComment");
const addCommentSection = document.getElementById("addCommentSection");

const reviewMessage = document.getElementById("reviewMessage");

const reviewCount = document.getElementById("reviewCount");

const urlParams = new URLSearchParams(window.location.search);
const songId = urlParams.get("id");

let currentUser = null;

let reviewsCache = [];
let commentsCache = [];

let unsubscribeReviews = null;
let unsubscribeComments = null;

if (!songId) {
    if (commentsList) {
        commentsList.textContent = "Không tìm thấy bài hát.";
    }
} else {
    startReviews();
}


function startReviews() {
    const reviewsRef = collection(
        db,
        "songs",
        songId,
        "reviews"
    );

    const reviewsQuery = query(
        reviewsRef,
        orderBy("createdAt", "desc")
    );

    unsubscribeReviews = onSnapshot(
        reviewsQuery,
        (snapshot) => {
            reviewsCache = snapshot.docs.map(item => ({
                id: item.id,
                ...item.data()
            }));

        },
        (error) => {
            console.error("Lỗi tải đánh giá:", error);
            ratingMessage.textContent = "Không thể tải đánh giá.";
        }
    );

    const commentsRef = collection(
        db,
        "songs",
        songId,
        "comments"
    );

    const commentsQuery = query(
        commentsRef,
        orderBy("createdAt", "desc")
    );

    unsubscribeComments = onSnapshot(
        commentsQuery,
        (snapshot) => {
            commentsCache = snapshot.docs.map(item => ({
                id: item.id,
                ...item.data()
            }));

            renderComments();
        },
        (error) => {
            console.error("Lỗi tải bình luận:", error);

            commentsList.textContent =
                "Không thể tải bình luận. Hãy kiểm tra Firestore Rules.";
        }
    );

    onAuthStateChanged(auth, (user) => {
        currentUser = user;

        if (!user) {
            addCommentSection.style.display = "none";
            showLoginMessage();
        } else {
            addCommentSection.style.display = "block";
            removeLoginMessage();
        }

        renderComments();
    });

    setupSubmitButton();
}

function setupSubmitButton() {
    submitBtn.addEventListener("click", async () => {

        if (!currentUser) {
            alert("Vui lòng đăng nhập để bình luận.");
            return;
        }

        const content = commentInput.value.trim();

        if (!content) {
            reviewMessage.textContent =
                "Hãy nhập bình luận hoặc chọn số sao.";

            return;
        }

        if (content.length > 1000) {
            reviewMessage.textContent =
                "Bình luận không được vượt quá 1000 ký tự.";

            return;
        }

        const userId = currentUser.uid;

        const username =
            currentUser.displayName ||
            currentUser.email?.split("@")[0] ||
            "Người dùng";

        const avatar = currentUser.photoURL || DEFAULT_AVATAR;

        submitBtn.disabled = true;
        submitBtn.textContent = "Đang gửi...";

        try {

            // 1. Tạo bình luận mới
            if (content) {
                await addDoc(
                    collection(db, "songs", songId, "comments"),
                    {
                        authorUid: userId,
                        authorName: username,
                        avatar: avatar,
                        content: content,
                        createdAt: serverTimestamp()
                    }
                );
            }

            // 2. Lưu hoặc cập nhật đánh giá sao
            // Mỗi User chỉ có một document review
            if (selectedRating >= 1 && selectedRating <= 5) {

                const reviewRef = doc(
                    db,
                    "songs",
                    songId,
                    "reviews",
                    userId
                );

                const reviewData = {
                    authorUid: userId,
                    authorName: username,
                    avatar: avatar,
                    rating: selectedRating,
                    updatedAt: serverTimestamp()
                };

                await setDoc(
                    reviewRef,
                    reviewData,
                    { merge: true }
                );

                ratingMessage.textContent =
                    `Bạn đã đánh giá ${selectedRating}/5 sao.`;
            }

            commentInput.value = "";
            reviewMessage.textContent =
                "Đã gửi thành công!";

        } catch (error) {
            console.error("Lỗi gửi bình luận:", error);

            reviewMessage.textContent =
                "Không thể gửi: " + error.message;

        } finally {
            submitBtn.disabled = false;
            submitBtn.textContent = "Gửi bình luận";
        }
    });
}

// ==============================
// RENDER COMMENTS
// ==============================

function renderComments() {
    commentsList.innerHTML = "";

    // Hiển thị bình luận mới và bình luận cũ
    // Bình luận cũ trước đây được lưu trong reviews
    const oldComments = reviewsCache
        .filter(review => review.content)
        .map(review => ({
            ...review,
            id: "old_" + review.id,
            isOld: true
        }));

    const allComments = [
        ...commentsCache,
        ...oldComments
    ];

    allComments.sort((a, b) => {
        const timeA = a.createdAt?.toMillis?.() || 0;
        const timeB = b.createdAt?.toMillis?.() || 0;

        return timeB - timeA;
    });

    if (allComments.length === 0) {
        commentsList.textContent =
            "Chưa có bình luận nào. Hãy là người đầu tiên!";
        return;
    }

    allComments.forEach(comment => {

        const item = document.createElement("div");
        item.className = "comment";

        // Header
        const header = document.createElement("div");
        header.className = "comment-header";

        const userInfo = document.createElement("div");
        userInfo.className = "review-user";

        const avatar = document.createElement("img");
        avatar.className = "review-avatar";
        avatar.src = comment.avatar || DEFAULT_AVATAR;
        avatar.alt = "Avatar";

        avatar.onerror = () => {
            avatar.onerror = null;
            avatar.src = DEFAULT_AVATAR;
        };

        const name = document.createElement("strong");
        name.className = "comment-author";
        name.textContent = comment.authorName || "Người dùng";

        const date = document.createElement("span");
        date.className = "comment-date";

        if (comment.createdAt?.toDate) {
            date.textContent =
                comment.createdAt.toDate().toLocaleDateString("vi-VN");
        } else {
            date.textContent = "Vừa đăng";
        }

        userInfo.append(avatar, name);
        header.append(userInfo, date);

        // Content
        const content = document.createElement("p");
        content.className = "comment-content";
        content.textContent = comment.content || "";

        item.append(header, content);

        // Chỉ chủ sở hữu được xóa bình luận mới
        if (
            currentUser &&
            currentUser.uid === comment.authorUid &&
            !comment.isOld
        ) {
            const actions = document.createElement("div");
            actions.className = "review-actions";

            const deleteBtn = document.createElement("button");
            deleteBtn.textContent = "Xóa";

            deleteBtn.addEventListener("click", async () => {

                if (!confirm("Bạn có chắc muốn xóa bình luận này?")) {
                    return;
                }

                try {
                    await deleteDoc(
                        doc(
                            db,
                            "songs",
                            songId,
                            "comments",
                            comment.id
                        )
                    );

                } catch (error) {
                    console.error(error);
                    alert("Không thể xóa bình luận.");
                }
            });

            actions.appendChild(deleteBtn);
            item.appendChild(actions);
        }

        commentsList.appendChild(item);
    });
}

function showLoginMessage() {
    removeLoginMessage();

    const message = document.createElement("p");
    message.id = "loginReviewMessage";
    message.className = "login-to-comment";

    message.textContent = "Vui lòng ";

    const link = document.createElement("a");
    link.href = "login.html";
    link.textContent = "đăng nhập";

    message.append(
        link,
        document.createTextNode(" để bình luận và đánh giá.")
    );

    commentsList.appendChild(message);
}

function removeLoginMessage() {
    document.getElementById("loginReviewMessage")?.remove();
}

window.addEventListener("beforeunload", () => {
    unsubscribeReviews?.();
    unsubscribeComments?.();
});
