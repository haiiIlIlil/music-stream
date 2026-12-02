
import { firebaseConfig } from "./firebase-config.js";

import {
    initializeApp
} from "https://www.gstatic.com/firebasejs/12.19.0/firebase-app.js";

import {
    getAuth,
    createUserWithEmailAndPassword,
    signInWithEmailAndPassword,
    GoogleAuthProvider,
    signInWithPopup,
    sendPasswordResetEmail,
    setPersistence,
    browserLocalPersistence,
    browserSessionPersistence,
    updateProfile
} from "https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js";

import {
    getFirestore,
    doc,
    setDoc,
    getDoc
} from "https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js";


const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

const googleProvider = new GoogleAuthProvider();

const loginForm = document.getElementById("loginForm");
const registerForm = document.getElementById("registerForm");

function showMessage(form, message, success = false) {
    if (!form) return;

    let box = form.querySelector(".auth-message");

    if (!box) {
        box = document.createElement("p");
        box.className = "auth-message";
        box.style.margin = "12px 0";
        box.style.fontSize = "14px";
        form.prepend(box);
    }

    box.textContent = message;
    box.style.color = success ? "green" : "red";
}

function getErrorMessage(error) {
    console.error("Firebase error:", error.code, error.message);

    const errors = {
        "auth/email-already-in-use":
            "Email này đã được đăng ký.",

        "auth/invalid-email":
            "Email không hợp lệ.",

        "auth/invalid-credential":
            "Email hoặc mật khẩu không chính xác.",

        "auth/weak-password":
            "Mật khẩu phải có ít nhất 6 ký tự.",

        "auth/operation-not-allowed":
            "Hãy bật Email/Password trong Firebase Authentication.",

        "auth/unauthorized-domain":
            "Domain chưa được cho phép trong Firebase.",

        "auth/popup-closed-by-user":
            "Bạn đã đóng cửa sổ đăng nhập Google.",

        "auth/popup-blocked":
            "Trình duyệt đã chặn cửa sổ đăng nhập.",

        "permission-denied":
            "Firestore từ chối truy cập. Hãy kiểm tra Security Rules.",

        "auth/network-request-failed":
            "Lỗi kết nối mạng."
    };

    return errors[error.code] || error.message ||
        "Đã xảy ra lỗi. Vui lòng thử lại.";
}

const passwordInput = document.getElementById("password");

if (passwordInput && registerForm) {
    const strengthBars = registerForm.querySelector(".strength-bars");
    const strengthText = document.getElementById("strengthText");

    passwordInput.addEventListener("input", () => {
        const password = passwordInput.value;

        let score = 0;

        if (password.length >= 6) score++;
        if (password.length >= 8) score++;
        if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score++;
        if (/[0-9]/.test(password)) score++;
        if (/[^a-zA-Z0-9]/.test(password)) score++;

        strengthBars.className = "strength-bars";

        if (password.length === 0) {
            strengthText.textContent = "Độ mạnh mật khẩu";
            return;
        }

        if (score <= 2) {
            strengthBars.classList.add("weak");
            strengthText.textContent = "Yếu";
        }
        else if (score === 3) {
            strengthBars.classList.add("medium");
            strengthText.textContent = "Trung bình";
        }
        else if (score === 4) {
            strengthBars.classList.add("strong");
            strengthText.textContent = "Mạnh";
        }
        else {
            strengthBars.classList.add("very-strong");
            strengthText.textContent = "Rất mạnh";
        }
    });
}

if (registerForm) {
    registerForm.addEventListener("submit", async (event) => {
        event.preventDefault();

        // user + email

        const username =
            document.getElementById("username").value.trim();

        const email =
            document.getElementById("email").value.trim();

        const password =
            document.getElementById("password").value;

        const confirmPassword =
            document.getElementById("confirmPassword").value;

        const agree =
            document.getElementById("terms").checked;

        if (username.length < 3) {
            showMessage(
                registerForm,
                "Tên người dùng phải có ít nhất 3 ký tự."
            );
            return;
        }

        //mk

        if (password.length < 6) {
            showMessage(
                registerForm,
                "Mật khẩu phải có ít nhất 6 ký tự."
            );
            return;
        }

        if (password !== confirmPassword) {
            showMessage(
                registerForm,
                "Mật khẩu xác nhận không khớp."
            );
            return;
        }

        //dk

        if (!agree) {
            showMessage(
                registerForm,
                "Bạn cần đồng ý với điều khoản dịch vụ."
            );
            return;
        }

        //dang dk

        const button = registerForm.querySelector(
            'button[type="submit"]'
        );

        if (button) button.disabled = true;

        try {
            const credential =
                await createUserWithEmailAndPassword(
                    auth,
                    email,
                    password
                );

            const user = credential.user;

            await updateProfile(user, {
                displayName: username
            });

            await setDoc(doc(db, "users", user.uid), {
                username: username,
                email: user.email,
                created_at: new Date().toISOString()
            });

            showMessage(
                registerForm,
                "Đăng ký thành công! Đang chuyển đến trang đăng nhập...",
                true
            );

            registerForm.reset();

            setTimeout(() => {
                window.location.href = "login.html";
            }, 1200);

        //loi

        } catch (error) {
            showMessage(
                registerForm,
                getErrorMessage(error)
            );

            if (auth.currentUser) {
                console.warn(
                    "Tài khoản Authentication hiện tại:",
                    auth.currentUser.uid
                );
            }

        } finally {
            if (button) button.disabled = false;
        }
    });
}

if (loginForm) {
    loginForm.addEventListener("submit", async (event) => {
        event.preventDefault();
        
        //user + email

        const email =
            document.getElementById("email").value.trim();

        //mk

        const password =
            document.getElementById("password").value;

        //nho

        const remember =
            document.getElementById("remember").checked;

        const button = loginForm.querySelector(
            'button[type="submit"]'
        );

        if (button) button.disabled = true;

        try {
            await setPersistence(
                auth,
                remember
                    ? browserLocalPersistence
                    : browserSessionPersistence
            );

            const credential =
                await signInWithEmailAndPassword(
                    auth,
                    email,
                    password
                );

            const user = credential.user;

            const userDoc = await getDoc(
                doc(db, "users", user.uid)
            );

            if (!userDoc.exists()) {
                console.warn(
                    "Tài khoản chưa có hồ sơ trong Firestore."
                );
            }

            showMessage(
                loginForm,
                "Đăng nhập thành công!",
                true
            );

            setTimeout(() => {
                window.location.href = "index.html";
            }, 500);

        } catch (error) {
            showMessage(
                loginForm,
                getErrorMessage(error)
            );

        } finally {
            if (button) button.disabled = false;
        }
    });
}

// async function loginWithGoogle() {
//     const form = loginForm || registerForm;

//     try {
//         const result = await signInWithPopup(
//             auth,
//             googleProvider
//         );

//         const user = result.user;
//         const userRef = doc(db, "users", user.uid);
//         const userDoc = await getDoc(userRef);

//         if (!userDoc.exists()) {
//             await setDoc(userRef, {
//                 username: user.displayName || "Google User",
//                 email: user.email,
//                 photoURL: user.photoURL || "",
//                 created_at: new Date().toISOString()
//             });
//         }

//         window.location.href = "index.html";

//     } catch (error) {
//         if (form) {
//             showMessage(form, getErrorMessage(error));
//         } else {
//             alert(getErrorMessage(error));
//         }
//     }
// }

// document.querySelectorAll(".social-btn.google").forEach((button) => {
//     button.addEventListener("click", (event) => {
//         event.preventDefault();
//         loginWithGoogle();
//     });
// });

document.querySelectorAll(".forgot-password").forEach((link) => {
    link.addEventListener("click", async (event) => {
        event.preventDefault();

        //email

        const email =
            document.getElementById("email").value.trim();

        if (!email) {
            showMessage(
                loginForm,
                "Hãy nhập email trước khi đặt lại mật khẩu."
            );
            return;
        }

        try {
            await sendPasswordResetEmail(auth, email);

            showMessage(
                loginForm,
                "Nếu email hợp lệ, hướng dẫn đặt lại mật khẩu sẽ được gửi đến hộp thư của bạn.",
                true
            );

        } catch (error) {
            showMessage(loginForm, getErrorMessage(error));
        }
    });
});

document.querySelectorAll(".toggle-password").forEach((button) => {
    button.addEventListener("click", () => {
        const wrapper = button.closest(".password-wrapper");
        const input = wrapper.querySelector("input");
        const icon = button.querySelector("i");

        if (input.type === "password") {
            input.type = "text";
            icon.classList.replace("fa-eye", "fa-eye-slash");
        } else {
            input.type = "password";
            icon.classList.replace("fa-eye-slash", "fa-eye");
        }
    });
});