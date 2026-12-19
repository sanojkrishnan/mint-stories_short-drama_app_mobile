import { useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { baseURL } from '../services/apiClient';
import { resolveCoverUrl } from '../services/coverUrl';

type Props = { thumbnail?: string; cover?: string };

// Keep the cover behind the thumbnail while its image downloads or if it fails.
export function EpisodePoster({ thumbnail, cover }: Props) {
  const image = resolveCoverUrl(thumbnail, baseURL);
  const fallback = resolveCoverUrl(cover, baseURL);
  const [loaded, setLoaded] = useState(false);

  // Release the cover after the episode artwork is decoded.
  function showThumbnail() {
    setLoaded(true);
  }

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {!loaded && fallback && fallback !== image &&
        <Image fadeDuration={0} source={{ uri: fallback }} resizeMode="contain" style={StyleSheet.absoluteFill} />}
      {image && <Image fadeDuration={0} source={{ uri: image }} resizeMode="contain" onLoad={showThumbnail} style={StyleSheet.absoluteFill} />}
    </View>
  );
}
