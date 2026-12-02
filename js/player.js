class MusicPlayer {
    constructor() {
        this.audio = document.getElementById('audioPlayer');
        this.playlist = [];
        this.currentIndex = 0;
        this.isPlaying = false;
        this.isShuffle = false;
        this.isRepeat = false;
        this.volume = 1;
        
        this.init();
    }

    init() {
        this.loadFromStorage();
        this.setupEventListeners();
        this.updateUI();
    }

    setupEventListeners() {
        const playBtn = document.getElementById('playPauseBtn');
        if (playBtn) {
            playBtn.addEventListener('click', () => this.togglePlay());
        }

        const nextBtn = document.getElementById('nextBtn');
        if (nextBtn) {
            nextBtn.addEventListener('click', () => this.next());
        }

        const prevBtn = document.getElementById('prevBtn');
        if (prevBtn) {
            prevBtn.addEventListener('click', () => this.previous());
        }

        const likeBtn = document.getElementById('likeBtn');
        if (likeBtn) {
            likeBtn.addEventListener('click', () => this.toggleLike());
        }

        const shuffleBtn = document.getElementById('shuffleBtn');
        if (shuffleBtn) {
            shuffleBtn.addEventListener('click', () => this.toggleShuffle());
        }
        const repeatBtn = document.getElementById('repeatBtn');
        if (repeatBtn) {
            repeatBtn.addEventListener('click', () => this.toggleRepeat());
        }

        const volumeSlider = document.getElementById('volumeSlider');
        if (volumeSlider) {
            volumeSlider.addEventListener('input', (e) => {
                this.setVolume(parseFloat(e.target.value));
            });
        }

        const volumeBtn = document.getElementById('volumeBtn');
        if (volumeBtn) {
            volumeBtn.addEventListener('click', () => this.toggleMute());
        }

        const progressBar = document.getElementById('progressBar');
        if (progressBar) {
            progressBar.addEventListener('click', (e) => {
                const rect = progressBar.getBoundingClientRect();
                const percent = (e.clientX - rect.left) / rect.width;
                this.seek(percent);
            });
        }

        this.audio.addEventListener('timeupdate', () => this.updateProgress());
        this.audio.addEventListener('ended', () => this.onSongEnded());
        this.audio.addEventListener('loadedmetadata', () => this.updateDuration());
    }

    loadPlaylist(songs, startIndex = 0) {
        this.playlist = songs;
        this.currentIndex = startIndex;
        if (this.playlist.length > 0) {
            this.loadSong(this.playlist[this.currentIndex]);
        }
        this.saveToStorage();
    }
        
    loadSong(song) {
        if (!song) return;

        this.currentSong = song;

        if (song.previewUrl) {
            this.audio.src = song.previewUrl;
        } else {
            this.audio.src =
                'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3';
        }

        document.getElementById('currentSongImage').src =
            song.image || 'assets/images/default-album.jpg';

        document.getElementById('currentSongTitle').textContent = song.title;
        document.getElementById('currentSongArtist').textContent = song.artist;

        this.updateLikeButton();
        this.saveToStorage();
    }

    togglePlay() {
        if (this.audio.src) {
            if (this.isPlaying) {
                this.audio.pause();
            } else {
                this.audio.play();
            }
            this.isPlaying = !this.isPlaying;
            this.updatePlayButton();
        }
    }

    
updateLikeButton() {
    const likeBtn = document.getElementById('likeBtn');
    if (!likeBtn || !this.currentSong) return;

    const isLiked = window.auth?.isLiked?.(this.currentSong.id) ?? false;

    likeBtn.classList.toggle('liked', isLiked);
    likeBtn.textContent = isLiked ? '♥' : '♡';
}

    toggleLike() {
        if (!this.currentSong) {
            console.warn('Chưa có bài hát đang được chọn.');
            return;
        }

        if (!window.auth?.isAuthenticated?.()) {
            alert('Hãy đăng nhập để yêu thích bài hát!');
            return;
        }

        if (typeof window.auth.toggleLike !== 'function') {
            console.error('Chưa khởi tạo hàm toggleLike trong home-auth.js');
            return;
        }

        window.auth.toggleLike(this.currentSong.id);
        this.updateLikeButton();
    }


    updatePlayButton() {
        const playBtn = document.getElementById('playPauseBtn');
        if (playBtn) {
            playBtn.innerHTML = this.isPlaying ? 
                '<i class="fas fa-pause"></i>' : 
                '<i class="fas fa-play"></i>';
        }
    }

    next() {
        if (this.playlist.length === 0) return;

        if (this.isShuffle) {
            this.currentIndex = Math.floor(Math.random() * this.playlist.length);
        } else {
            this.currentIndex = (this.currentIndex + 1) % this.playlist.length;
        }

        this.loadSong(this.playlist[this.currentIndex]);
        if (this.isPlaying) {
            this.audio.play();
        }
    }

    previous() {
        if (this.playlist.length === 0) return;

        if (this.isShuffle) {
            this.currentIndex = Math.floor(Math.random() * this.playlist.length);
        } else {
            this.currentIndex = (this.currentIndex - 1 + this.playlist.length) % this.playlist.length;
        }

        this.loadSong(this.playlist[this.currentIndex]);
        if (this.isPlaying) {
            this.audio.play();
        }
    }

    toggleShuffle() {
        this.isShuffle = !this.isShuffle;
        const shuffleBtn = document.getElementById('shuffleBtn');
        if (shuffleBtn) {
            shuffleBtn.style.opacity = this.isShuffle ? '1' : '0.8';
            shuffleBtn.style.color = this.isShuffle ? '#667eea' : 'white';
        }
    }

    toggleRepeat() {
        this.isRepeat = !this.isRepeat;
        const repeatBtn = document.getElementById('repeatBtn');
        if (repeatBtn) {
            repeatBtn.style.opacity = this.isRepeat ? '1' : '0.8';
            repeatBtn.style.color = this.isRepeat ? '#667eea' : 'white';
        }
    }

    setVolume(value) {
        this.volume = value;
        this.audio.volume = value;
        
        const volumeBtn = document.getElementById('volumeBtn');
        if (volumeBtn) {
            if (value === 0) {
                volumeBtn.innerHTML = '<i class="fas fa-volume-mute"></i>';
            } else if (value < 0.5) {
                volumeBtn.innerHTML = '<i class="fas fa-volume-down"></i>';
            } else {
                volumeBtn.innerHTML = '<i class="fas fa-volume-up"></i>';
            }
        }
    }

    toggleMute() {
        if (this.audio.volume > 0) {
            this.lastVolume = this.audio.volume;
            this.setVolume(0);
        } else {
            this.setVolume(this.lastVolume || 1);
        }
    }

    seek(percent) {
        if (this.audio.duration) {
            this.audio.currentTime = percent * this.audio.duration;
        }
    }

    updateProgress() {
        if (this.audio.duration) {
            const progress = (this.audio.currentTime / this.audio.duration) * 100;
            document.getElementById('progress').style.width = `${progress}%`;
            
            document.getElementById('currentTime').textContent = this.formatTime(this.audio.currentTime);
        }
    }

    updateDuration() {
        document.getElementById('duration').textContent = this.formatTime(this.audio.duration);
    }

    formatTime(seconds) {
        if (isNaN(seconds)) return '0:00';
        const mins = Math.floor(seconds / 60);
        const secs = Math.floor(seconds % 60);
        return `${mins}:${secs.toString().padStart(2, '0')}`;
    }

    onSongEnded() {
        if (this.isRepeat) {
            this.audio.currentTime = 0;
            this.audio.play();
        } else {
            this.next();
        }
    }

    saveToStorage() {
        const playerState = {
            playlist: this.playlist,
            currentIndex: this.currentIndex,
            isShuffle: this.isShuffle,
            isRepeat: this.isRepeat,
            volume: this.volume
        };
        localStorage.setItem('playerState', JSON.stringify(playerState));
    }

    loadFromStorage() {
        const saved = localStorage.getItem('playerState');
        if (saved) {
            const state = JSON.parse(saved);
            this.playlist = state.playlist || [];
            this.currentIndex = state.currentIndex || 0;
            this.isShuffle = state.isShuffle || false;
            this.isRepeat = state.isRepeat || false;
            this.volume = state.volume || 1;
            
            this.setVolume(this.volume);
            
            if (this.playlist.length > 0) {
                this.loadSong(this.playlist[this.currentIndex]);
            }
        }
    }

    updateUI() {

        const shuffleBtn = document.getElementById('shuffleBtn');
        if (shuffleBtn) {
            shuffleBtn.style.opacity = this.isShuffle ? '1' : '0.8';
            shuffleBtn.style.color = this.isShuffle ? '#667eea' : 'white';
        }

        const repeatBtn = document.getElementById('repeatBtn');
        if (repeatBtn) {
            repeatBtn.style.opacity = this.isRepeat ? '1' : '0.8';
            repeatBtn.style.color = this.isRepeat ? '#667eea' : 'white';
        }

        const volumeSlider = document.getElementById('volumeSlider');
        if (volumeSlider) {
            volumeSlider.value = this.volume;
        }
    }

    getCurrentSong() {
        return this.playlist[this.currentIndex];
    }
}

const player = new MusicPlayer();