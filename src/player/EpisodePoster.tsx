import { useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { baseURL } from '../services/apiClient';
import { resolveCoverUrl } from '../services/coverUrl';
import { videoFit } from './videoLayout';

type Props = { thumbnail?: string; cover?: string; fillTile?: boolean };

// Keep the cover behind the thumbnail while its image downloads or if it fails.
export function EpisodePoster({ thumbnail, cover, fillTile }: Props) {
  const image = resolveCoverUrl(thumbnail, baseURL);
  const fallback = resolveCoverUrl(cover, baseURL);
  const [loaded, setLoaded] = useState(false);
  const [fit, setFit] = useState<'cover' | 'contain'>('cover');

  // Release the cover after the episode artwork is decoded.
  function showThumbnail() {
    setLoaded(true);
  }

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}
      onLayout={fillTile ? undefined : event => setFit(videoFit(event.nativeEvent.layout))}>
      {!loaded && fallback && fallback !== image &&
        <Image fadeDuration={0} source={{ uri: fallback }} resizeMode={fit} style={StyleSheet.absoluteFill} />}
      {image && <Image fadeDuration={0} source={{ uri: image }} resizeMode={fit} onLoad={showThumbnail} style={StyleSheet.absoluteFill} />}
    </View>
  );
}
