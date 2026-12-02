import communityMusic from "./community-music.js";

const form = document.getElementById("uploadSongForm");

const titleInput = document.getElementById("songTitle");
const artistInput = document.getElementById("songArtist");
const albumInput = document.getElementById("songAlbum");
const genreInput = document.getElementById("songGenre");

const audioInput = document.getElementById("audioFile");
const coverInput = document.getElementById("coverFile");

const coverPreview = document.getElementById("coverPreview");

const uploadBtn = document.getElementById("uploadBtn");
const uploadMessage = document.getElementById("uploadMessage");

const mySongsList = document.getElementById("mySongsList");

const adminSection = document.getElementById("adminSection");
const pendingSongsList = document.getElementById("pendingSongsList");

let editingSongId = null;

coverInput.addEventListener("change", () => {
  const file = coverInput.files[0];

  if (!file) return;

  coverPreview.src = URL.createObjectURL(file);
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();

  const title = titleInput.value.trim();
  const artist = artistInput.value.trim();
  const album = albumInput.value.trim();
  const genre = genreInput.value;

  const audioFile = audioInput.files[0];
  const imageFile = coverInput.files[0];

  uploadBtn.disabled = true;
  uploadBtn.textContent = "Đang tải lên...";

  uploadMessage.textContent = "";

  try {
    if (editingSongId) {
      await communityMusic.updateSong(editingSongId, {
        title,
        artist,
        album,
        genre,
      });

      editingSongId = null;

      uploadMessage.textContent = "Cập nhật bài hát thành công!";
    } else {
      await communityMusic.uploadSong({
        title,
        artist,
        album,
        genre,
        audioFile,
        imageFile,

        onProgress: ({ stage, percent }) => {
          if (stage === "audio") {
            uploadBtn.textContent = `Đang tải nhạc... ${percent}%`;
          }

          if (stage === "image") {
            uploadBtn.textContent = `Đang tải ảnh bìa... ${percent}%`;
          }

          if (stage === "complete") {
            uploadBtn.textContent = "Hoàn tất!";
          }
        },
      });

      uploadMessage.textContent =
        "Đăng bài hát thành công! Bài hát đang chờ kiểm duyệt";
    }

    form.reset();

    coverPreview.src = "https://placehold.co/300x300?text=Cover";

    await loadMySongs();
    await loadPendingSongs();
  } catch (error) {
    console.error(error);

    uploadMessage.textContent = error.message || "Không thể đăng bài hát.";
  } finally {
    uploadBtn.disabled = false;
    uploadBtn.innerHTML = '<i class="fas fa-upload"></i> Đăng bài hát';
  }
});

async function loadMySongs() {
  try {
    const songs = await communityMusic.getMySongs();

    mySongsList.innerHTML = "";

    if (songs.length === 0) {
      mySongsList.textContent = "Bạn chưa đóng góp bài hát nào.";
      return;
    }

    songs.forEach((song) => {
      const card = createSongItem(song);

      const status = document.createElement("span");
      status.className = "song-status";
      status.textContent = getStatusText(song.status);

      const editBtn = document.createElement("button");
      editBtn.textContent = "Sửa";

      editBtn.addEventListener("click", () => {
        titleInput.value = song.title || "";
        artistInput.value = song.artist || "";
        albumInput.value = song.album || "";
        genreInput.value = song.genre || "";

        editingSongId = song.id;

        uploadBtn.textContent = "Lưu thay đổi";

        window.scrollTo({
          top: 0,
          behavior: "smooth",
        });
      });

      const deleteBtn = document.createElement("button");
      deleteBtn.textContent = "Xóa";

      deleteBtn.addEventListener("click", async () => {
        if (!confirm("Bạn có chắc muốn xóa bài hát này?")) {
          return;
        }

        try {
          await communityMusic.deleteSong(song.id);
          await loadMySongs();
          await loadPendingSongs();
        } catch (error) {
          alert(error.message);
        }
      });

      const actions = document.createElement("div");
      actions.className = "song-actions";

      actions.append(status, editBtn, deleteBtn);

      card.appendChild(actions);
      mySongsList.appendChild(card);
    });
  } catch (error) {
    console.error(error);
    mySongsList.textContent = error.message;
  }
}

async function loadPendingSongs() {
    try {
        const admin = await communityMusic.isAdmin();

        adminSection.hidden = !admin;

        if (!admin) return;

        const songs = await communityMusic.getPendingSongs();

        pendingSongsList.innerHTML = "";

        const pendingCount = document.getElementById("pendingCount");

        if (pendingCount) {
            pendingCount.textContent = songs.length;
        }

        if (songs.length === 0) {
            pendingSongsList.innerHTML = `
                <div class="pending-empty">
                    <i class="fas fa-check-circle"></i>
                    <p>Không có bài hát nào đang chờ duyệt.</p>
                </div>
            `;
            return;
        }

        songs.forEach(song => {
            const card = document.createElement("div");
            card.className = "pending-song-card";

            const image = document.createElement("img");
            image.src = song.coverUrl || song.image;
            image.alt = song.title;

            const info = document.createElement("div");
            info.className = "pending-song-info";

            const title = document.createElement("h3");
            title.textContent = song.title;

            const artist = document.createElement("p");
            artist.textContent = "Nghệ sĩ: " + song.artist;

            const album = document.createElement("p");
            album.textContent = "Album: " + (song.album || "Single");

            const owner = document.createElement("small");
            owner.textContent = "Đăng bởi: " + (song.ownerName || "User");

            info.append(title, artist, album, owner);

            const audio = document.createElement("audio");
            audio.controls = true;
            audio.preload = "none";
            audio.src = song.audioUrl;

            info.appendChild(audio);

            const actions = document.createElement("div");
            actions.className = "pending-actions";

            const approveBtn = document.createElement("button");
            approveBtn.className = "approve-btn";
            approveBtn.innerHTML = '<i class="fas fa-check"></i> Duyệt';

            approveBtn.addEventListener("click", async () => {
                if (!confirm("Bạn muốn duyệt bài hát này?")) return;

                try {
                    approveBtn.disabled = true;

                    await communityMusic.moderateSong(
                        song.id,
                        "approved"
                    );

                    await loadPendingSongs();
                    await loadMySongs();

                } catch (error) {
                    alert(error.message);
                    approveBtn.disabled = false;
                }
            });

            const rejectBtn = document.createElement("button");
            rejectBtn.className = "reject-btn";
            rejectBtn.innerHTML = '<i class="fas fa-times"></i> Từ chối';

            rejectBtn.addEventListener("click", async () => {
                if (!confirm("Bạn muốn từ chối bài hát này?")) return;

                try {
                    rejectBtn.disabled = true;

                    await communityMusic.moderateSong(
                        song.id,
                        "rejected"
                    );

                    await loadPendingSongs();

                } catch (error) {
                    alert(error.message);
                    rejectBtn.disabled = false;
                }
            });

            actions.append(approveBtn, rejectBtn);

            card.append(image, info, actions);

            pendingSongsList.appendChild(card);
        });

    } catch (error) {
        console.error("Lỗi tải danh sách chờ duyệt:", error);
        pendingSongsList.textContent = error.message;
    }
}

function createSongItem(song) {
  const card = document.createElement("div");
  card.className = "uploaded-song-card";

  const image = document.createElement("img");
  image.src = song.coverUrl;
  image.alt = song.title;

  const info = document.createElement("div");
  info.className = "uploaded-song-info";

  const title = document.createElement("h3");
  title.textContent = song.title;

  const artist = document.createElement("p");
  artist.textContent = song.artist;

  const owner = document.createElement("small");
  owner.textContent = "Đăng bởi: " + (song.ownerName || "User");

  info.append(title, artist, owner);

  const audio = document.createElement("audio");
  audio.controls = true;
  audio.preload = "none";
  audio.src = song.audioUrl;

  card.append(image, info, audio);

  return card;
}

function getStatusText(status) {
  if (status === "approved") return "Đã duyệt";
  if (status === "rejected") return "Bị từ chối";
  return "Đang chờ duyệt";
}

async function init() {
  try {
    const user = await communityMusic.getCurrentUser();

    if (!user) {
      window.location.href = "login.html";
      return;
    }

    const profile = await communityMusic.getUserProfile();

    console.log("Current user:", user.uid);
    console.log("Current role:", profile.role);

    await loadMySongs();
    await loadPendingSongs();
  } catch (error) {
    console.error("Lỗi khởi tạo trang:", error);

    uploadMessage.textContent = error.message || "Không thể tải dữ liệu.";
  }
}

init();

const refreshPendingBtn = document.getElementById("refreshPendingBtn");

if (refreshPendingBtn) {
    refreshPendingBtn.addEventListener("click", async () => {
        await loadPendingSongs();
    });
}