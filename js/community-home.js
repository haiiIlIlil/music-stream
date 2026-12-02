
import communityMusic from "./community-music.js";

const container = document.getElementById("communitySongsList");

async function loadCommunitySongs() {
    if (!container) return;

    try {
        const songs = await communityMusic.getApprovedSongs();

        container.innerHTML = "";

        if (songs.length === 0) {
            container.innerHTML = `
                <div class="community-empty">
                    <i class="fas fa-music"></i>
                    <h3>Chưa có bài hát nào</h3>
                    <p>Hãy là người đầu tiên chia sẻ âm nhạc với cộng đồng!</p>
                    <a href="add-song.html">
                        <i class="fas fa-plus"></i>
                        Đóng góp ngay
                    </a>
                </div>
            `;
            return;
        }

        songs.forEach(song => {
            const card = document.createElement("article");
            card.className = "community-song-card";

            const image = document.createElement("img");
            image.className = "community-song-cover";
            image.src = song.coverUrl;
            image.alt = song.title;
            image.loading = "lazy";

            image.onerror = () => {
                image.src = "https://placehold.co/300x300?text=Music";
            };

            const info = document.createElement("div");
            info.className = "community-song-info";

            const title = document.createElement("h3");
            title.textContent = song.title;

            const artist = document.createElement("p");
            artist.textContent = song.artist;

            const owner = document.createElement("span");
            owner.textContent = `Đóng góp bởi ${song.ownerName || "User"}`;

            info.append(title, artist, owner);

            const playButton = document.createElement("button");
            playButton.className = "community-play-btn";
            playButton.innerHTML = '<i class="fas fa-play"></i>';
            playButton.title = "Nghe bài hát";

            playButton.addEventListener("click", () => {
                window.location.href =
                    `song.html?id=${encodeURIComponent(song.id)}`;
            });

            card.append(image, info, playButton);

            card.addEventListener("click", (event) => {
                if (event.target.closest("button")) return;

                window.location.href =
                    `song.html?id=${encodeURIComponent(song.id)}`;
            });

            container.appendChild(card);
        });

    } catch (error) {
        console.error("Community songs:", error);

        container.innerHTML = `
            <div class="community-empty community-error">
                <i class="fas fa-exclamation-circle"></i>
                <h3>Không thể tải nhạc cộng đồng</h3>
                <p>${escapeHTML(error.message)}</p>
            </div>
        `;
    }
}

function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[char]);
}

loadCommunitySongs();
