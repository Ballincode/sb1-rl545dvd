import React, { useState, useRef, useEffect } from 'react';
import { View, TouchableOpacity, StyleSheet, Dimensions, Text, Platform, Modal, Alert } from 'react-native';
import { VideoView, useVideoPlayer } from 'expo-video';
import { Play, Pause, Volume2, VolumeX, Maximize, X, RotateCcw } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

interface VideoPlayerProps {
  uri: string;
  style?: any;
  showControls?: boolean;
  autoPlay?: boolean;
  loop?: boolean;
}

export default function VideoPlayer({ 
  uri, 
  style, 
  showControls = false, 
  autoPlay = true, 
  loop = true 
}: VideoPlayerProps) {
  const [isPlaying, setIsPlaying] = useState(autoPlay);
  const [isMuted, setIsMuted] = useState(true);
  const [showControlsOverlay, setShowControlsOverlay] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  
  const hideControlsTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Create video player
  const player = useVideoPlayer(uri, (player) => {
    player.loop = loop;
    player.muted = false;
    
    // Set up event listeners
    player.addListener('statusChange', (status) => {
      console.log('Video status changed:', status);
      setIsLoading(status.isLoaded === false);
      
      if (status.error) {
        console.error('Video error:', status.error);
        setHasError(true);
      }
    });

    player.addListener('playingChange', (isPlaying) => {
      setIsPlaying(isPlaying);
    });

    player.addListener('timeUpdate', (time) => {
      setCurrentTime(time.currentTime);
      setDuration(time.duration);
    });

    if (autoPlay) {
      player.play();
    }
  });

  // Auto-hide controls
  const resetControlsTimer = () => {
    if (hideControlsTimeoutRef.current) {
      clearTimeout(hideControlsTimeoutRef.current);
    }
    
    if (isPlaying && showControls) {
      hideControlsTimeoutRef.current = setTimeout(() => {
        setShowControlsOverlay(false);
      }, 3000);
    }
  };

  useEffect(() => {
    resetControlsTimer();
    return () => {
      if (hideControlsTimeoutRef.current) {
        clearTimeout(hideControlsTimeoutRef.current);
      }
    };
  }, [isPlaying, showControlsOverlay]);

  const handlePlayPause = () => {
    try {
      if (isPlaying) {
        player.pause();
      } else {
        player.play();
      }
    } catch (error) {
      console.error('Error toggling play/pause:', error);
    }
  };

  const handleMuteToggle = () => {
    try {
      player.muted = !player.muted;
      setIsMuted(player.muted);
    } catch (error) {
      console.error('Error toggling mute:', error);
    }
  };

  const handleVideoPress = () => {
    // Just toggle play/pause on tap
    handlePlayPause();
  };

  const handleFullscreenToggle = () => {
    setIsFullscreen(!isFullscreen);
  };

  const handleRestart = () => {
    try {
      player.currentTime = 0;
      player.play();
    } catch (error) {
      console.error('Error restarting video:', error);
    }
  };

  const handleSeek = (percentage: number) => {
    try {
      if (duration > 0) {
        const seekTime = (percentage / 100) * duration;
        player.currentTime = seekTime;
      }
    } catch (error) {
      console.error('Error seeking video:', error);
    }
  };

  const formatTime = (seconds: number) => {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = Math.floor(seconds % 60);
    return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`;
  };

  const progressPercentage = duration > 0 ? (currentTime / duration) * 100 : 0;

  const renderControls = (isFullscreenMode = false) => {
    if (!showControls) return null;

    return (
      <View style={[styles.controlsOverlay, isFullscreenMode && styles.fullscreenControls]}>
        {/* Top controls for fullscreen */}
        {isFullscreenMode && (
          <View style={styles.topControls}>
            <TouchableOpacity 
              style={styles.exitFullscreenButton} 
              onPress={() => setIsFullscreen(false)}
            >
              <X size={24} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
        )}

        {/* Center play button */}
        <View style={styles.centerControls}>
          {hasError ? (
            <View style={styles.errorContainer}>
              <Text style={styles.errorText}>Video unavailable</Text>
              <TouchableOpacity style={styles.retryButton} onPress={() => setHasError(false)}>
                <RotateCcw size={20} color="#FFFFFF" />
                <Text style={styles.retryText}>Retry</Text>
              </TouchableOpacity>
            </View>
          ) : isLoading ? (
            <View style={styles.loadingContainer}>
              <Text style={styles.loadingText}>Loading...</Text>
            </View>
          ) : (
            <TouchableOpacity style={styles.playButton} onPress={handlePlayPause}>
              {isPlaying ? (
                <Pause size={isFullscreenMode ? 48 : 32} color="#FFFFFF" />
              ) : (
                <Play size={isFullscreenMode ? 48 : 32} color="#FFFFFF" />
              )}
            </TouchableOpacity>
          )}
        </View>

        {/* Bottom controls */}
        <View style={[styles.bottomControls, isFullscreenMode && styles.fullscreenBottomControls]}>
          {/* Progress bar */}
          <View style={styles.progressContainer}>
            <View style={styles.progressBar}>
              <View 
                style={[styles.progressFill, { width: `${progressPercentage}%` }]} 
              />
              <TouchableOpacity
                style={[styles.progressThumb, { left: `${progressPercentage}%` }]}
                onPress={() => {}}
              />
            </View>
          </View>

          {/* Control buttons */}
          <View style={styles.controlsRow}>
            <View style={styles.leftControls}>
              <TouchableOpacity style={styles.controlButton} onPress={handleMuteToggle}>
                {isMuted ? (
                  <VolumeX size={18} color="#FFFFFF" />
                ) : (
                  <Volume2 size={18} color="#FFFFFF" />
                )}
              </TouchableOpacity>

              <TouchableOpacity style={styles.controlButton} onPress={handleRestart}>
                <RotateCcw size={18} color="#FFFFFF" />
              </TouchableOpacity>
            </View>

            <View style={styles.centerTime}>
              <Text style={styles.timeText}>
                {formatTime(currentTime)} / {formatTime(duration)}
              </Text>
            </View>

            <View style={styles.rightControls}>
              {!isFullscreenMode && (
                <TouchableOpacity style={styles.controlButton} onPress={handleFullscreenToggle}>
                  <Maximize size={18} color="#FFFFFF" />
                </TouchableOpacity>
              )}
            </View>
          </View>
        </View>
      </View>
    );
  };

  const renderVideoPlayer = (isFullscreenMode = false) => (
    <TouchableOpacity 
      style={isFullscreenMode ? styles.fullscreenVideoContainer : styles.videoContainer}
      onPress={handleVideoPress}
      activeOpacity={1}
    >
      <VideoView
        player={player}
        style={styles.video}
        allowsFullscreen={false}
        allowsPictureInPicture={false}
      />
      {renderControls(isFullscreenMode)}
    </TouchableOpacity>
  );

  return (
    <>
      {/* Regular video player */}
      <View style={[styles.container, style]}>
        {renderVideoPlayer(false)}
      </View>

      {/* Fullscreen modal */}
      <Modal
        visible={isFullscreen}
        animationType="fade"
        presentationStyle="fullScreen"
        onRequestClose={() => setIsFullscreen(false)}
      >
        <SafeAreaView style={styles.fullscreenModal}>
          {renderVideoPlayer(true)}
        </SafeAreaView>
      </Modal>
    </>
  );
}

const { width, height } = Dimensions.get('window');

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#000000',
    borderRadius: 12,
    overflow: 'hidden',
    position: 'relative',
  },
  videoContainer: {
    width: '100%',
    height: 240,
    position: 'relative',
  },
  video: {
    width: '100%',
    height: '100%',
  },
  controlsOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'space-between',
  },
  fullscreenControls: {
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
  },
  topControls: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    padding: 20,
  },
  exitFullscreenButton: {
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    borderRadius: 20,
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  centerControls: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  playButton: {
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    borderRadius: 40,
    width: 80,
    height: 80,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  loadingContainer: {
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    borderRadius: 20,
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  loadingText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontFamily: 'Inter-Medium',
  },
  errorContainer: {
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    borderRadius: 20,
    paddingHorizontal: 20,
    paddingVertical: 15,
    alignItems: 'center',
  },
  errorText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontFamily: 'Inter-Medium',
    marginBottom: 10,
  },
  retryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#3B82F6',
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: 15,
    gap: 5,
  },
  retryText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontFamily: 'Inter-Medium',
  },
  bottomControls: {
    padding: 15,
  },
  fullscreenBottomControls: {
    padding: 30,
  },
  progressContainer: {
    marginBottom: 15,
  },
  progressBar: {
    height: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
    borderRadius: 2,
    position: 'relative',
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#3B82F6',
    borderRadius: 2,
  },
  progressThumb: {
    position: 'absolute',
    top: -6,
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#3B82F6',
    marginLeft: -8,
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  controlsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  leftControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 15,
  },
  centerTime: {
    flex: 1,
    alignItems: 'center',
  },
  rightControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 15,
  },
  controlButton: {
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    borderRadius: 20,
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  timeText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontFamily: 'Inter-Medium',
  },
  fullscreenModal: {
    flex: 1,
    backgroundColor: '#000000',
  },
  fullscreenVideoContainer: {
    flex: 1,
    width: '100%',
    height: '100%',
  },
});