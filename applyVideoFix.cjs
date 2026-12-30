const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, 'node_modules/expo-video/android/src/main/java/expo/modules/video');

// Keep the Android integration reproducible after npm ci. Fail loudly on incompatible SDK changes.
function patch(relative, changes) {
  const file = path.join(root, relative);
  const original = fs.readFileSync(file, 'utf8');
  let source = original;
  for (const [before, after] of changes) {
    if (source.includes(after)) continue;
    if (!source.includes(before)) throw new Error('Review expo-video PiP integration in ' + relative);
    source = source.replace(before, after);
  }
  if (original !== source) fs.writeFileSync(file, source);
}

patch('utils/PictureInPictureHelperFragment.kt', [
  ['  fun onPictureInPictureStop()', '  fun onPictureInPictureStop()\n  fun onVideoWindowHidden()'],
  ['  override fun onPictureInPictureModeChanged', [
    '  // Android can suspend JS before reporting that the user dismissed PiP.',
    '  override fun onStop() {',
    '    listener?.get()?.onVideoWindowHidden()',
    '    super.onStop()',
    '  }',
    '',
    '  override fun onPictureInPictureModeChanged',
  ].join('\n')],
]);

patch('managers/PictureInPictureManager.kt', [
  ['PictureInPictureParams.Builder().build()', 'PictureInPictureParams.Builder().setAspectRatio(Rational(9, 16)).build()'],
  ['applyPiPParams(it, autoEnterPiP, view.pipParams.aspectRatio)', 'applyPiPParams(it, autoEnterPiP, Rational(9, 16))'],
  ['  override fun onPictureInPictureStop()', [
    '  // Pause on actual window disappearance, never during the visible expand transition.',
    '  override fun onVideoWindowHidden() {',
    '    if (isInPiP) currentPiPViewCandidate.get()?.videoPlayer?.player?.pause()',
    '  }',
    '',
    '  override fun onPictureInPictureStop()',
  ].join('\n')],
  ['    videoView?.addView(playerView)', [
    '    videoView?.addView(playerView)',
    '    videoView?.requestLayout()',
    '    rootView.requestLayout()',
  ].join('\n')],
]);

// Automatic entry and source-rectangle updates must also carry portrait dimensions.
patch('utils/PictureInPictureUtils.kt', [
  ['PictureInPictureParams.Builder().setSourceRectHint(rectHint)',
    'PictureInPictureParams.Builder().setAspectRatio(Rational(9, 16)).setSourceRectHint(rectHint)'],
  ['val safeAspectRatio = aspectRatio?.takeIf { it.toFloat() in 0.41841..2.39 }',
    'val safeAspectRatio = Rational(9, 16)'],
]);
