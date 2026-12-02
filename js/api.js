class iTunesAPI {
    constructor() {
        this.baseURL = 'https://itunes.apple.com';
        this.cache = new Map();
    }

    async searchSongs(term, limit = 20) {
        try {
            const cacheKey = `search_${term}_${limit}`;
            if (this.cache.has(cacheKey)) {
                return this.cache.get(cacheKey);
            }

            const response = await fetch(
                `${this.baseURL}/search?term=${encodeURIComponent(term)}&media=music&entity=song&limit=${limit}`
            );
            
            if (!response.ok) {
                throw new Error('Network response was not ok');
            }
            
            const data = await response.json();
            const songs = this.formatSongs(data.results);
            
            this.cache.set(cacheKey, songs);
            return songs;
        } catch (error) {
            console.error('Error searching songs:', error);
            return [];
        }
    }

    async getTopSongs(limit = 20) {
        try {
            const cacheKey = `top_${limit}`;
            if (this.cache.has(cacheKey)) {
                return this.cache.get(cacheKey);
            }

            const response = await fetch(
                `${this.baseURL}/us/rss/topsongs/limit=${limit}/json`
            );
            
            if (!response.ok) {
                throw new Error('Network response was not ok');
            }
            
            const data = await response.json();
            const songs = this.formatSongsFromFeed(data.feed.entry);
            
            this.cache.set(cacheKey, songs);
            return songs;
        } catch (error) {
            console.error('Error fetching top songs:', error);
            return this.getMockSongs(); // Fallback to mock data
        }
    }

    async getSongById(id) {
        try {
            const cacheKey = `song_${id}`;
            if (this.cache.has(cacheKey)) {
                return this.cache.get(cacheKey);
            }

            const response = await fetch(
                `${this.baseURL}/lookup?id=${id}`
            );
            
            if (!response.ok) {
                throw new Error('Network response was not ok');
            }
            
            const data = await response.json();
            if (data.results && data.results.length > 0) {
                const song = this.formatSong(data.results[0]);
                this.cache.set(cacheKey, song);
                return song;
            }
            return null;
        } catch (error) {
            console.error('Error fetching song:', error);
            return null;
        }
    }

    async getRelatedSongs(artistId, genre, limit = 10) {
        try {
            const cacheKey = `related_${artistId || genre}_${limit}`;
            if (this.cache.has(cacheKey)) {
                return this.cache.get(cacheKey);
            }

            let url;
            if (artistId) {
                url = `${this.baseURL}/lookup?id=${artistId}&entity=song&limit=${limit}`;
            } else if (genre) {
                url = `${this.baseURL}/search?term=${encodeURIComponent(genre)}&media=music&entity=song&limit=${limit}`;
            } else {
                return [];
            }

            const response = await fetch(url);
            
            if (!response.ok) {
                throw new Error('Network response was not ok');
            }
            
            const data = await response.json();
            const songs = this.formatSongs(data.results.slice(1)); // Skip first if it's artist
            this.cache.set(cacheKey, songs);
            return songs;
        } catch (error) {
            console.error('Error fetching related songs:', error);
            return [];
        }
    }

    formatSongs(results) {
        return results.map(result => this.formatSong(result));
    }

    formatSongsFromFeed(entries) {
        return entries.map(entry => ({
            id: entry.id.attributes['im:id'],
            title: entry['im:name'].label,
            artist: entry['im:artist'].label,
            artistId: entry['im:artist'].attributes?.href?.split('/').pop() || null,
            album: entry['im:collection']?.['im:name'].label || 'Unknown Album',
            image: entry['im:image'][2].label || entry['im:image'][0].label,
            previewUrl: entry.link[1]?.attributes?.href || entry.link[0]?.attributes?.href,
            genre: entry.category.attributes.label,
            releaseDate: entry['im:releaseDate']?.label,
            duration: 0,
            isLiked: false
        }));
    }

    formatSong(result) {
        return {
            id: result.trackId || result.collectionId || Math.random().toString(36).substr(2, 9),
            title: result.trackName || 'Unknown Title',
            artist: result.artistName || 'Unknown Artist',
            artistId: result.artistId || null,
            album: result.collectionName || 'Unknown Album',
            image: result.artworkUrl100 || 'https://via.placeholder.com/100x100',
            previewUrl: result.previewUrl || null,
            genre: result.primaryGenreName || 'Unknown Genre',
            releaseDate: result.releaseDate || null,
            duration: result.trackTimeMillis || 0,
            trackPrice: result.trackPrice || 0,
            currency: result.currency || 'USD',
            isLiked: false
        };
    }

    getMockSongs() {
        return [
            {
                id: '1',
                title: 'Mock Song 1',
                artist: 'Mock Artist 1',
                album: 'Mock Album 1',
                image: 'https://via.placeholder.com/100x100',
                previewUrl: null,
                genre: 'Pop',
                duration: 180000,
                isLiked: false
            },
            {
                id: '2',
                title: 'Mock Song 2',
                artist: 'Mock Artist 2',
                album: 'Mock Album 2',
                image: 'https://via.placeholder.com/100x100',
                previewUrl: null,
                genre: 'Rock',
                duration: 240000,
                isLiked: false
            },
            {
                id: '3',
                title: 'Mock Song 3',
                artist: 'Mock Artist 3',
                album: 'Mock Album 3',
                image: 'https://via.placeholder.com/100x100',
                previewUrl: null,
                genre: 'Hip Hop',
                duration: 210000,
                isLiked: false
            }
        ];
    }
}

const api = new iTunesAPI();