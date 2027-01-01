# Mint Stories mobile

The Expo and React Native app uses TypeScript, React Navigation, Axios and native video playback. The backend owns account state, publication, prices and grants.

## Development setup

Install Node.js, npm and the Android SDK with platform tools and a compatible JDK. For iOS use macOS and Xcode. Run npm ci in this directory. The postinstall script applies applyVideoFix.cjs. Review that patch whenever upgrading video dependencies.

Configure a private .env before building. Use a native development build for native sign-in, rewarded ads, sharing and picture-in-picture. Expo Go alone cannot validate all native integrations.

~~~sh
npx expo run:android
~~~

Use **npx expo run:ios** on a configured Mac. For later JavaScript iterations use **npm start** with the installed build. Rebuild after native module, plugin or platform identifier changes.

| Purpose | Configuration names |
|---|---|
| Networking | EXPO_PUBLIC_API_BASE_URL including /api/v1 |
| Platform | ANDROID_PACKAGE_NAME, IOS_BUNDLE_IDENTIFIER, ANDROID_GOOGLE_SERVICES_FILE |
| Sign-in | EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID, EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID, GOOGLE_IOS_URL_SCHEME, EXPO_PUBLIC_FACEBOOK_APP_ID, EXPO_PUBLIC_FACEBOOK_CLIENT_TOKEN |
| Ads | ADMOB_ANDROID_APP_ID, ADMOB_IOS_APP_ID, META_SKADNETWORK_IDS, EXPO_PUBLIC_ANDROID_REWARDED_UNIT, EXPO_PUBLIC_IOS_REWARDED_UNIT |
| Ad timing | EXPO_PUBLIC_AD_LOAD_TIMEOUT_MS, EXPO_PUBLIC_AD_CONFIRM_ATTEMPTS, EXPO_PUBLIC_AD_CONFIRM_INTERVAL_MS |
| Store and push | EXPO_PUBLIC_REVENUECAT_ANDROID_KEY, EXPO_PUBLIC_REVENUECAT_IOS_KEY, EXPO_PUBLIC_EAS_PROJECT_ID |

Treat bundled settings as public. Use provider-designated client identifiers only. Keep server signing keys, private provider secrets and webhook credentials on the backend. For a physical phone, check that the device can reach the API health route. Development host substitution in apiClient.ts can follow Metro for private HTTP addresses. Confirm the port, Wi-Fi isolation and USB forwarding independently.

## Startup and navigation

~~~mermaid
flowchart TD
  Entry[index.ts] --> App[App.tsx]
  App --> Intro[CompanyIntro and SplashScreen]
  App --> Launch[launch.ts] --> Tokens[tokenStorage.ts]
  Launch --> Client[apiClient.ts]
  App --> Providers[Theme, safe area and VIP membership]
  Providers --> Tabs[MainTabs.tsx]
  Tabs --> Stacks[HomeStack.tsx]
  Tabs --> Wallet[Rewards or VIP pass]
  Tabs --> Profile[Profile, support and notifications]
  Tabs --> Resume[ResumeCard]
  Stacks --> Home[Home and search]
  Stacks --> Library[Library]
  Stacks --> Feed[For You]
  Home --> Open[useOpenSeries]
  Library --> Open
  Resume --> Open
  Open --> Player[PlayerScreen]
  Feed --> Player
  Player --> Pager[EpisodePager or ForYouPager]
  Pager --> Episode[EpisodePlayer] --> Surface[VideoSurface]
  Wallet --> Services[Viewer services]
  Profile --> Services
  Episode --> Services
  Services --> Client --> API[Backend API]
~~~

Launch shares one session restoration operation. A saved refresh token rotates on startup. A rejected token can fall back to guest creation. Keep transient network failures retryable. SecureStore holds session material. Social login links the active viewer through the backend. Preserve account cleanup on logout and deletion. Guests can participate in rewards and social actions. Purchasing requires sign-in.

## Player call sequence

~~~mermaid
sequenceDiagram
  participant UI as Series tile
  participant Data as drama.ts and progress.ts
  participant API
  participant Player as EpisodePlayer
  UI->>Data: Open or resume series
  Data->>API: Read series, checkpoint, access and episode window
  Data-->>Player: Episode number, artwork and position
  Player->>API: GET episode play
  alt Eligible but unpaid
    API-->>Player: UNLOCK_REQUIRED
    Player->>API: Unlock only when allowed by the action
    Player->>API: Request playback again after grant
  end
  API-->>Player: Signed HLS URL and playback metadata
  Player->>Delivery: Signed playlists and segments from returned URL
  Player->>API: Social start, watch samples and history
~~~

## Where to make changes

- **Home and library** use home, homeRows, catalogue, library and drama services. Keep first load, pagination, manual refresh and resume behavior distinct. Library refreshes on entry. The floating card uses episode artwork and stays outside playback.
- **Player** uses PlayerTransition for the 300 ms screen transition and EpisodeTransition for decoded video. Keep pager layout, episode selection and next-series movement separate. Check usePagerLayout, usePageSettlement and useNextSeries before changing swipe behavior.
- **Access** comes from eligible and requiresUnlock. The latter can be selectable while unpaid. playback.ts can attempt a coin unlock on automatic forward movement. Preserve the explicit unlock flow, ad confirmation and insufficient-balance options. Never charge on a metadata read or URL renewal.
- **Media** uses server-authorized quality, including VIP-only 1080p. Speed is a player control. Keep the original aspect ratio across screen sizes and picture-in-picture. Test close, expand, background audio and screen capture behavior on a device.
- **Progress** separates resume position, first-frame social activity and analytics. Pass the existing playback identifier when renewing a signed URL. Avoid replaying writes during render or after an account switch.
- **Rewards** use server-supplied products and task availability. Separate task submission from claiming pending credits. Confirm provider rewards with the backend before updating balances. Purchase and ad callbacks belong to the server.
- **Presentation** uses theme providers, shared colors and loading components. Preserve section boundaries, local retries and the error strip. Test dark and light themes, narrow screens and safe areas.

## Verification

Run **npm run typecheck** and **node --test test/*.test.mjs**. On a development device verify fresh guest startup, social sign-in, search, resume, a locked episode, interrupted playback, picture-in-picture, notifications, favorites, reward collection and offline recovery. Use provider test environments for ads and purchases. For a missing native module check the installed binary and app.config.js before debugging the API.

## HTTP request map

All paths are relative to **/api/v1**. A colon marks a path parameter and *asset represents the remaining media path. Viewer includes authenticated guests. API only means the endpoint is available without a direct call identified in this client. The router column links to the request validation and handler registration.

| Method | Path | Access | Caller or entry point | Router |
|---|---|---|---|---|
| POST | `/analytics/view` | Viewer | progress.ts | [view](../backend/src/routes/view.routes.js) |
| POST | `/auth/guest` | Installation | apiClient.ts | [auth](../backend/src/routes/auth.routes.js) |
| POST | `/auth/logout` | Refresh token | apiClient.ts | [auth](../backend/src/routes/auth.routes.js) |
| POST | `/auth/refresh` | Refresh token | apiClient.ts | [auth](../backend/src/routes/auth.routes.js) |
| POST | `/auth/social` | Viewer | socialSignIn.ts | [auth](../backend/src/routes/auth.routes.js) |
| GET | `/categories` | Public | catalogue.ts | [catalogue](../backend/src/routes/catalogue.routes.js) |
| GET | `/covers/:filename` | Public | Artwork loader | [cover](../backend/src/routes/cover.routes.js) |
| GET | `/dramas` | Public | homeRows.ts | [catalogue](../backend/src/routes/catalogue.routes.js) |
| GET | `/dramas/:dramaId` | Public | drama.ts / home.ts | [catalogue](../backend/src/routes/catalogue.routes.js) |
| GET | `/dramas/:dramaId/episodes` | Public | drama.ts / home.ts | [catalogue](../backend/src/routes/catalogue.routes.js) |
| GET | `/dramas/:dramaId/next` | Viewer | useNextSeries | [release](../backend/src/routes/release.routes.js) |
| PUT | `/episodes/:episodeId/like` | Viewer | social.ts | [social](../backend/src/routes/social.routes.js) |
| DELETE | `/episodes/:episodeId/like` | Viewer | social.ts | [social](../backend/src/routes/social.routes.js) |
| GET | `/episodes/:episodeId/play` | Viewer | playback.ts | [playback](../backend/src/routes/playback.routes.js) |
| PUT | `/episodes/:episodeId/quality` | Viewer | playback.ts | [playback](../backend/src/routes/playback.routes.js) |
| POST | `/episodes/:episodeId/share` | Viewer | social.ts | [social](../backend/src/routes/social.routes.js) |
| GET | `/episodes/:episodeId/social` | Viewer | API only | [social](../backend/src/routes/social.routes.js) |
| POST | `/episodes/:episodeId/social/start` | Viewer | social.ts | [social](../backend/src/routes/social.routes.js) |
| GET | `/episodes/:episodeId/stream/*asset` | Local signed URL | Native HLS player | [playback](../backend/src/routes/playback.routes.js) |
| POST | `/favorites/:dramaId` | Viewer | drama.ts / library.ts | [user](../backend/src/routes/user.routes.js) |
| DELETE | `/favorites/:dramaId` | Viewer | drama.ts / library.ts | [user](../backend/src/routes/user.routes.js) |
| GET | `/for-you` | Viewer | API only | [release](../backend/src/routes/release.routes.js) |
| GET | `/for-you/feed` | Viewer | forYou.ts | [release](../backend/src/routes/release.routes.js) |
| PUT | `/history` | Viewer | progress.ts / library.ts / drama.ts | [user](../backend/src/routes/user.routes.js) |
| GET | `/home` | Public | home.ts | [catalogue](../backend/src/routes/catalogue.routes.js) |
| GET | `/home/trending` | Public | homeRows.ts | [catalogue](../backend/src/routes/catalogue.routes.js) |
| GET | `/me` | Viewer | VipMembership | [user](../backend/src/routes/user.routes.js) |
| DELETE | `/me` | Member and provider proof | apiClient.ts | [user](../backend/src/routes/user.routes.js) |
| PUT | `/me` | Viewer | API only | [user](../backend/src/routes/user.routes.js) |
| GET | `/me/favorites` | Viewer | drama.ts / library.ts | [user](../backend/src/routes/user.routes.js) |
| GET | `/me/history` | Viewer | progress.ts / library.ts / drama.ts | [user](../backend/src/routes/user.routes.js) |
| GET | `/me/notifications` | Viewer | notifications.ts | [release](../backend/src/routes/release.routes.js) |
| PUT | `/me/notifications/clear` | Viewer | notifications.ts | [release](../backend/src/routes/release.routes.js) |
| PUT | `/me/notifications/open` | Viewer | notifications.ts | [release](../backend/src/routes/release.routes.js) |
| PUT | `/me/push` | Viewer | releaseAlerts.ts | [release](../backend/src/routes/release.routes.js) |
| GET | `/releases` | Viewer | releaseAlerts.ts | [release](../backend/src/routes/release.routes.js) |
| GET | `/rewards` | Viewer | rewards.ts / RewardsScreen | [reward](../backend/src/routes/reward.routes.js) |
| POST | `/rewards/checkin` | Viewer | rewards.ts / RewardsScreen | [reward](../backend/src/routes/reward.routes.js) |
| POST | `/rewards/claim` | Viewer | rewards.ts / RewardsScreen | [reward](../backend/src/routes/reward.routes.js) |
| POST | `/rewards/collect` | Viewer | useRewardClaims | [reward](../backend/src/routes/reward.routes.js) |
| GET | `/rewards/series/:id/access` | Viewer | drama.ts | [reward](../backend/src/routes/reward.routes.js) |
| POST | `/rewards/unlock` | Viewer | playback.ts | [reward](../backend/src/routes/reward.routes.js) |
| GET | `/rewards/vip` | Viewer | rewards.ts / RewardsScreen | [reward](../backend/src/routes/reward.routes.js) |
| GET | `/search` | Public | SearchScreen | [catalogue](../backend/src/routes/catalogue.routes.js) |
| POST | `/support` | Viewer | ProfileSupport | [support](../backend/src/routes/support.routes.js) |

## Project file tree

This snapshot covers application source, tests, assets, scripts and project configuration. Generated native projects, local credentials, dependencies, build output, logs and raw benchmark data are excluded.

~~~text
mobile/
+-- app.config.js
+-- app.json
+-- App.tsx
+-- applyVideoFix.cjs
+-- assets/
|   +-- adaptive-icon.png
|   +-- icon.png
|   +-- vidssave.com coins clink sound effects 48KBPS.mp3
+-- index.ts
+-- package-lock.json
+-- package.json
+-- README.md
+-- src/
|   +-- catalogue/
|   |   +-- ForYouScreen.tsx
|   |   +-- SearchScreen.tsx
|   |   +-- StoryGrid.tsx
|   |   +-- usePagedList.ts
|   +-- drama/
|   |   +-- DramaScreen.tsx
|   |   +-- DramaSummary.tsx
|   +-- home/
|   |   +-- HomeScreen.tsx
|   |   +-- HomeStates.tsx
|   |   +-- ResumeCard.tsx
|   |   +-- StoryCard.tsx
|   |   +-- storyPages.ts
|   |   +-- StoryStrip.tsx
|   |   +-- useReleaseAlerts.ts
|   |   +-- useResumeDrag.ts
|   +-- library/
|   |   +-- LibraryScreen.tsx
|   +-- loading/
|   |   +-- errorNotice.ts
|   |   +-- ErrorStrip.tsx
|   |   +-- FilmReel.tsx
|   |   +-- HomeSkeleton.tsx
|   |   +-- MintCoinLoader.tsx
|   |   +-- SectionBoundary.tsx
|   |   +-- Spinner.tsx
|   |   +-- SplashScreen.tsx
|   |   +-- StoryPlaceholder.tsx
|   |   +-- useErrorAlert.ts
|   |   +-- VideoLoader.tsx
|   +-- navigation/
|   |   +-- HomeStack.tsx
|   |   +-- MainTabs.tsx
|   +-- player/
|   |   +-- ActionButtons.tsx
|   |   +-- controlTimer.ts
|   |   +-- EpisodeActions.tsx
|   |   +-- episodeGridLayout.ts
|   |   +-- EpisodeGridPager.tsx
|   |   +-- EpisodePager.tsx
|   |   +-- EpisodePicker.tsx
|   |   +-- EpisodePlayer.tsx
|   |   +-- EpisodePoster.tsx
|   |   +-- EpisodeSelection.tsx
|   |   +-- EpisodeTransition.tsx
|   |   +-- ForYouPager.tsx
|   |   +-- LikeHeart.tsx
|   |   +-- loading.mp4
|   |   +-- OfferDrawerHost.tsx
|   |   +-- PictureInPicture.tsx
|   |   +-- PlaybackDetails.tsx
|   |   +-- PlaybackIcon.tsx
|   |   +-- PlayerControls.tsx
|   |   +-- PlayerHeader.tsx
|   |   +-- PlayerScreen.tsx
|   |   +-- PlayerTransition.tsx
|   |   +-- PlayerVip.tsx
|   |   +-- QualityMenu.tsx
|   |   +-- SeekBar.tsx
|   |   +-- seekPosition.ts
|   |   +-- SeriesIntro.tsx
|   |   +-- SeriesSummary.tsx
|   |   +-- UnlockEpisode.tsx
|   |   +-- unlockGesture.ts
|   |   +-- UnlockOptions.tsx
|   |   +-- useEpisodeWindow.ts
|   |   +-- useNextSeries.ts
|   |   +-- useOpenSeries.ts
|   |   +-- usePagerLayout.ts
|   |   +-- usePageSettlement.ts
|   |   +-- usePlaybackProgress.ts
|   |   +-- videoLayout.ts
|   |   +-- VideoSurface.tsx
|   |   +-- watchProgress.ts
|   +-- screens/
|   |   +-- CoinBalance.tsx
|   |   +-- CoinCelebration.tsx
|   |   +-- CompanyIntro.tsx
|   |   +-- countries.json
|   |   +-- DeleteAccount.tsx
|   |   +-- GooglePlayRating.tsx
|   |   +-- NotificationPanel.tsx
|   |   +-- ProfileAction.tsx
|   |   +-- ProfileScreen.tsx
|   |   +-- ProfileShortcuts.tsx
|   |   +-- ProfileSupport.tsx
|   |   +-- RewardButtons.tsx
|   |   +-- RewardsScreen.tsx
|   |   +-- ScreenHeader.tsx
|   |   +-- StoreOffers.tsx
|   |   +-- usePurchaseAccess.ts
|   |   +-- useRewardClaims.ts
|   |   +-- VipPlans.tsx
|   |   +-- VoxmintArtwork.ts
|   +-- services/
|   |   +-- accountStorage.ts
|   |   +-- apiClient.ts
|   |   +-- catalogue.ts
|   |   +-- coverUrl.ts
|   |   +-- drama.ts
|   |   +-- forYou.ts
|   |   +-- googleSignIn.ts
|   |   +-- home.ts
|   |   +-- homeRows.ts
|   |   +-- launch.ts
|   |   +-- library.ts
|   |   +-- mobileAds.ts
|   |   +-- notifications.ts
|   |   +-- playback.ts
|   |   +-- progress.ts
|   |   +-- recentSearches.ts
|   |   +-- releaseAlerts.ts
|   |   +-- rewards.ts
|   |   +-- shareCaption.ts
|   |   +-- shareSeries.ts
|   |   +-- social.ts
|   |   +-- socialSignIn.ts
|   |   +-- tokenStorage.ts
|   |   +-- VipMembership.tsx
|   +-- theme/
|       +-- colors.ts
|       +-- GoldPill.tsx
|       +-- MintCoin.tsx
|       +-- PageDots.tsx
|       +-- ThemeIcon.tsx
|       +-- ThemeProvider.tsx
|       +-- ThemeToggle.tsx
+-- test/
|   +-- controlTimer.test.mjs
|   +-- coverUrl.test.mjs
|   +-- episodeGridLayout.test.mjs
|   +-- errorNotice.test.mjs
|   +-- seekPosition.test.mjs
|   +-- shareCaption.test.mjs
|   +-- storyPages.test.mjs
|   +-- tokenStorage.test.mjs
|   +-- unlockGesture.test.mjs
|   +-- videoLayout.test.mjs
|   +-- watchProgress.test.mjs
+-- tsconfig.json
~~~

## Related references

[Decisions](../docs/DECISIONS.md) / [Data model](../docs/schema.md) / [API contract](../docs/api.md) / [admin](../admin/README.md) / [backend](../backend/README.md)

Links to sibling projects assume a shared workspace. Keep this guide synchronized with route changes. Never commit private environment files, real account data, tokens, signed URLs or provider credentials.

## Android distribution

Run **.\build-android.ps1 Preview** from PowerShell after installing dependencies and generating the native project. The preview uses an ARM64 release bundle with embedded JavaScript, the development certificate and a separate .preview application ID. It can run without Metro. Only its configured LAN host may use plain HTTP. Use disposable accounts on a trusted network. Rebuild after a backend address change. OAuth, push and purchases can need separate registration for the preview package and certificate.

For the store build, supply production settings outside version control. A local .env.local override takes priority over .env. Verify the package, OAuth clients, ad identifiers, billing products, notification project and public HTTPS API. Rebuild native configuration with **npx expo prebuild --platform android** after changing native settings. Review the result before building. Increment android.versionCode in app.config.js for each new store release.

Run **node check-release.cjs** and then **.\build-android.ps1 Play**. The script loads the local upload credential under the Windows user that created it. Store builds produce android/app/build/outputs/bundle/release/app-release.aab. The private keystore and Windows encrypted password stay outside the project. Keep a separately encrypted backup of the keystore and a recoverable password in an approved vault. The Windows encrypted file alone is not a portable backup. Never upload the private key to source control.

Use assets/play-store-icon.png for the listing. The store applies its own mask. The device launcher chooses the adaptive shape. Verify the signed bundle in internal testing with Play App Signing, register the app signing certificate with sign-in providers and check login, ads, purchase restoration, notifications, playback and account deletion. Complete the privacy policy, account deletion web link, data safety, content rating, ads declaration, target audience, review access, screenshots and feature graphic in Play Console. Check the target API and native library compatibility shown there before rollout.

## Media URL renewal

Pass the play response URL unchanged to Expo Video. It points to the local API during normal development or to a separate Worker in production. Never attach app authentication headers to the returned URL or log the query. Only the API knows the Worker origin.

VideoSurface schedules reauthorization ten seconds before expiry during active playback. It defers while paused and lets the separate membership timer handle VIP expiry. EpisodePlayer preserves WatchProgress and X-Playback-Id across the native source replacement. A renewal cannot request another automatic debit. Playback errors use the existing retry UI. Verify long playback, pause, seeking, backgrounding and PiP on actual devices before shipping. See [media flow](../docs/EDGE_MEDIA_ARCHITECTURE.md) and [local verification](../docs/EDGE_MEDIA_LOCAL_TESTING.md).
