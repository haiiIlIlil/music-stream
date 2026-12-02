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
    doc,
    getDoc,
    getDocs,
    setDoc,
    updateDoc,
    deleteDoc,
    query,
    where,
    serverTimestamp
} from "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

const auth = getAuth(app);
const db = getFirestore(app);

const CLOUD_NAME = "mkcpt6qy";
const UPLOAD_PRESET = "music_stream";

const AUDIO_MAX_SIZE = 25 * 1024 * 1024;
const IMAGE_MAX_SIZE = 5 * 1024 * 1024;

const AUDIO_EXTENSIONS = [
    "mp3", "m4a", "wav", "ogg", "aac"
];

const IMAGE_EXTENSIONS = [
    "jpg", "jpeg", "png", "webp"
];

let authInitialized = false;
let resolveAuthReady;

const authReady = new Promise((resolve) => {
    resolveAuthReady = resolve;
});

onAuthStateChanged(auth, (user) => {
    if (!authInitialized) {
        authInitialized = true;
        resolveAuthReady(user);
    }
});

async function getCurrentUser() {
    await authReady;
    return auth.currentUser;
}

async function getUserProfile() {
    const user = await getCurrentUser();

    if (!user) {
        throw new Error("Bạn cần đăng nhập.");
    }

    const snap = await getDoc(
        doc(db, "users", user.uid)
    );

    if (!snap.exists()) {
        throw new Error("Không tìm thấy hồ sơ người dùng.");
    }

    const data = snap.data();

    return {
        ...data,
        uid: user.uid,
        role: data.role || "user"
    };
}

async function isAdmin() {
    try {
        const profile = await getUserProfile();
        return profile.role === "admin";
    } catch (error) {
        console.error("Kiểm tra Admin thất bại:", error);
        return false;
    }
}


function getExtension(file) {
    return file.name.split(".").pop().toLowerCase();
}

function validateFiles(audioFile, imageFile) {
    if (!audioFile || !imageFile) {
        throw new Error("Vui lòng chọn file nhạc và ảnh bìa.");
    }

    const audioExt = getExtension(audioFile);
    const imageExt = getExtension(imageFile);

    if (!AUDIO_EXTENSIONS.includes(audioExt)) {
        throw new Error(
            "File nhạc phải là MP3, M4A, WAV, OGG hoặc AAC."
        );
    }

    if (!IMAGE_EXTENSIONS.includes(imageExt)) {
        throw new Error(
            "Ảnh phải là JPG, PNG hoặc WEBP."
        );
    }

    if (audioFile.size > AUDIO_MAX_SIZE) {
        throw new Error("File nhạc không được vượt quá 25MB.");
    }

    if (imageFile.size > IMAGE_MAX_SIZE) {
        throw new Error("Ảnh bìa không được vượt quá 5MB.");
    }
}

function uploadToCloudinary(file, resourceType, onProgress) {
    return new Promise((resolve, reject) => {
        const url =
            `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/${resourceType}/upload`;

        const formData = new FormData();

        formData.append("file", file);
        formData.append("upload_preset", UPLOAD_PRESET);

        const xhr = new XMLHttpRequest();

        xhr.open("POST", url);
        xhr.timeout = 180000;

        xhr.upload.addEventListener("progress", (event) => {
            if (event.lengthComputable && onProgress) {
                const percent = Math.round(
                    (event.loaded / event.total) * 100
                );

                onProgress(percent);
            }
        });

        xhr.onload = () => {
            let result;

            try {
                result = JSON.parse(xhr.responseText);
            } catch {
                reject(new Error("Cloudinary trả về dữ liệu không hợp lệ."));
                return;
            }

            if (xhr.status >= 200 && xhr.status < 300) {
                resolve(result);
            } else {
                reject(
                    new Error(
                        result.error?.message ||
                        `Upload thất bại (HTTP ${xhr.status}).`
                    )
                );
            }
        };

        xhr.onerror = () => {
            reject(new Error(
                "Không thể kết nối Cloudinary. Hãy kiểm tra mạng."
            ));
        };

        xhr.ontimeout = () => {
            reject(new Error(
                "Upload quá thời gian chờ. Hãy thử lại."
            ));
        };

        xhr.onabort = () => {
            reject(new Error("Upload đã bị hủy."));
        };

        xhr.send(formData);
    });
}

async function uploadSong({
    title,
    artist,
    album = "",
    genre = "",
    audioFile,
    imageFile,
    onProgress
}) {
    const profile = await getUserProfile();

    validateFiles(audioFile, imageFile);

    if (
        typeof title !== "string" || !title.trim() ||
        typeof artist !== "string" || !artist.trim()
    ) {
        throw new Error(
            "Tên bài hát và nghệ sĩ không được để trống."
        );
    }

    const songRef = doc(collection(db, "songs"));
    const songId = "community_" + songRef.id;

    if (onProgress) {
        onProgress({
            stage: "audio",
            percent: 0
        });
    }

    const audioResult = await uploadToCloudinary(
        audioFile,
        "video",
        (percent) => {
            if (onProgress) {
                onProgress({
                    stage: "audio",
                    percent
                });
            }
        }
    );

    if (onProgress) {
        onProgress({
            stage: "image",
            percent: 0
        });
    }

    const imageResult = await uploadToCloudinary(
        imageFile,
        "image",
        (percent) => {
            if (onProgress) {
                onProgress({
                    stage: "image",
                    percent
                });
            }
        }
    );

    const admin = profile.role === "admin";

    const songData = {
        id: songId,
        source: "community",

        title: title.trim(),
        artist: artist.trim(),
        album: album.trim() || "Single",
        genre: genre.trim() || "Unknown",

        audioUrl: audioResult.secure_url,
        coverUrl: imageResult.secure_url,

        previewUrl: audioResult.secure_url,
        image: imageResult.secure_url,

        audioPublicId: audioResult.public_id,
        imagePublicId: imageResult.public_id,

        ownerUid: profile.uid,
        ownerName:
            profile.username ||
            profile.displayName ||
            auth.currentUser?.displayName ||
            "User",

        status: admin ? "approved" : "pending",

        likes: 0,
        rating: 0,
        reviewCount: 0,

        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
    };

    try {
        console.log("Đang lưu bài hát vào Firestore:", songData);
    
        console.log("UID đăng nhập:", auth.currentUser?.uid);
console.log("UID chủ bài hát:", songData.ownerUid);
console.log("Source:", songData.source);
console.log("Status:", songData.status);
console.log("Song data:", songData);

await setDoc(
    doc(db, "songs", songId),
    songData
);

console.log("Đã lưu bài hát thành công!");
    
        console.log("Lưu Firestore thành công!");
    
    } catch (error) {
        console.error("Lỗi lưu Firestore:", error.code);
        console.error("Chi tiết:", error.message);
    
        throw error;
    }

    if (onProgress) {
        onProgress({
            stage: "complete",
            percent: 100
        });
    }

    return {
        id: songId,
        ...songData
    };
}

async function getApprovedSongs() {
    const q = query(
        collection(db, "songs"),
        where("source", "==", "community"),
        where("status", "==", "approved")
    );

    const snapshot = await getDocs(q);

    const songs = snapshot.docs.map((item) => {
        const data = item.data();

        return {
            id: item.id,
            ...data,
            image: data.coverUrl,
            previewUrl: data.audioUrl
        };
    });

    songs.sort((a, b) => {
        const timeA = a.createdAt?.toMillis?.() || 0;
        const timeB = b.createdAt?.toMillis?.() || 0;
        return timeB - timeA;
    });

    return songs;
}

async function getCommunitySong(songId) {
    const snapshot = await getDoc(
        doc(db, "songs", songId)
    );

    if (!snapshot.exists()) {
        return null;
    }

    const data = snapshot.data();

    if (data.source !== "community") {
        return null;
    }

    if (data.status !== "approved") {
        const user = await getCurrentUser();

        if (
            !user ||
            (
                user.uid !== data.ownerUid &&
                !(await isAdmin())
            )
        ) {
            return null;
        }
    }

    return {
        id: snapshot.id,
        ...data,
        image: data.coverUrl,
        previewUrl: data.audioUrl
    };
}

async function getMySongs() {
    const user = await getCurrentUser();

    if (!user) {
        throw new Error("Bạn cần đăng nhập.");
    }

    const q = query(
        collection(db, "songs"),
        where("source", "==", "community"),
        where("ownerUid", "==", user.uid)
    );

    const snapshot = await getDocs(q);

    const songs = snapshot.docs.map((item) => ({
        id: item.id,
        ...item.data()
    }));

    songs.sort((a, b) => {
        const timeA = a.createdAt?.toMillis?.() || 0;
        const timeB = b.createdAt?.toMillis?.() || 0;
        return timeB - timeA;
    });

    return songs;
}

async function getPendingSongs() {
    if (!(await isAdmin())) {
        throw new Error("Bạn không có quyền Admin.");
    }

    const q = query(
        collection(db, "songs"),
        where("source", "==", "community"),
        where("status", "==", "pending")
    );

    const snapshot = await getDocs(q);

    const songs = snapshot.docs.map((item) => ({
        id: item.id,
        ...item.data()
    }));

    songs.sort((a, b) => {
        const timeA = a.createdAt?.toMillis?.() || 0;
        const timeB = b.createdAt?.toMillis?.() || 0;

        return timeB - timeA;
    });

    return songs;
}

async function updateSong(songId, data) {
    const profile = await getUserProfile();

    const songRef = doc(db, "songs", songId);
    const snapshot = await getDoc(songRef);

    if (!snapshot.exists()) {
        throw new Error("Bài hát không tồn tại.");
    }

    const song = snapshot.data();

    if (song.source !== "community") {
        throw new Error("Không thể sửa bài hát này.");
    }

    if (
        song.ownerUid !== profile.uid &&
        profile.role !== "admin"
    ) {
        throw new Error("Bạn không có quyền sửa bài hát.");
    }

    if (
        typeof data.title !== "string" || !data.title.trim() ||
        typeof data.artist !== "string" || !data.artist.trim()
    ) {
        throw new Error(
            "Tên bài hát và nghệ sĩ không được để trống."
        );
    }

    await updateDoc(songRef, {
        title: data.title.trim(),
        artist: data.artist.trim(),
        album: (data.album || "").trim() || "Single",
        genre: (data.genre || "").trim() || "Unknown",
        updatedAt: serverTimestamp()
    });
}

async function moderateSong(songId, status) {
    if (!(await isAdmin())) {
        throw new Error("Bạn không có quyền Admin.");
    }

    if (!["approved", "rejected"].includes(status)) {
        throw new Error("Trạng thái không hợp lệ.");
    }

    const songRef = doc(db, "songs", songId);
    const snapshot = await getDoc(songRef);

    if (!snapshot.exists()) {
        throw new Error("Bài hát không tồn tại.");
    }

    if (snapshot.data().source !== "community") {
        throw new Error("Không thể duyệt bài hát này.");
    }

    await updateDoc(songRef, {
        status,
        updatedAt: serverTimestamp()
    });
}


async function deleteSong(songId) {
    const profile = await getUserProfile();

    const songRef = doc(db, "songs", songId);
    const snapshot = await getDoc(songRef);

    if (!snapshot.exists()) {
        throw new Error("Bài hát không tồn tại.");
    }

    const song = snapshot.data();

    if (song.source !== "community") {
        throw new Error("Không thể xóa bài hát này.");
    }

    if (
        song.ownerUid !== profile.uid &&
        profile.role !== "admin"
    ) {
        throw new Error("Bạn không có quyền xóa bài hát.");
    }

    await deleteDoc(songRef);
}

const communityMusic = {
    getCurrentUser,
    getUserProfile,
    isAdmin,
    uploadSong,
    getApprovedSongs,
    getCommunitySong,
    getMySongs,
    getPendingSongs,
    updateSong,
    moderateSong,
    deleteSong
};

window.communityMusic = communityMusic;

export default communityMusic;

console.log("Firebase Project:", firebaseConfig.projectId);