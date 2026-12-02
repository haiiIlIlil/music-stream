
import { db } from "./firebase.js";

import {
    doc,
    getDoc,
    setDoc,
    updateDoc,
    arrayUnion,
    arrayRemove,
    serverTimestamp
} from
    "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";

export async function taoHoSo(uid, username, email) {
    const userRef = doc(db, "users", uid);
    const snapshot = await getDoc(userRef);

    if (!snapshot.exists()) {
        await setDoc(userRef, {
            username,
            email,
            likedSongs: [],
            createdAt: serverTimestamp()
        });
    } else {
        await setDoc(userRef, {
            username,
            email
        }, { merge: true });
    }
}

export async function layHoSo(uid) {
    const snapshot = await getDoc(doc(db, "users", uid));
    return snapshot.exists() ? snapshot.data() : null;
}

export async function themBaiHatYeuThich(uid, songId) {
    await updateDoc(doc(db, "users", uid), {
        likedSongs: arrayUnion(songId)
    });
}

export async function boThichBaiHat(uid, songId) {
    await updateDoc(doc(db, "users", uid), {
        likedSongs: arrayRemove(songId)
    });
}
