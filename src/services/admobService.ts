import { Capacitor, type PluginListenerHandle } from "@capacitor/core";
import {
  AdMob,
  BannerAdOptions,
  BannerAdSize,
  BannerAdPosition,
  BannerAdPluginEvents,
  RewardAdPluginEvents,
} from "@capacitor-community/admob";
import { admobConfig } from "../config/admob";

class NativeAdMobService {
  private isInitialized = false;
  private isBannerShowing = false;
  private isShowingInterstitial = false;
  private appStartedAt = Date.now();
  private lastInterstitialAt = 0;
  private lastBannerStatus: { status: "idle" | "loading" | "loaded" | "error"; message?: string; timestamp?: string } = { status: "idle" };
  private lastInterstitialStatus: { status: "idle" | "loading" | "loaded" | "error"; message?: string; timestamp?: string } = { status: "idle" };
  private listenersRegistered = false;

  /**
   * Initializes the Google AdMob SDK on Android / iOS devices
   */
  async initialize(): Promise<boolean> {
    if (this.isInitialized) return true;

    try {
      if (Capacitor.isNativePlatform()) {
        await AdMob.initialize({
          initializeForTesting: admobConfig.isTestMode,
        });
        this.setupListeners();
      }

      this.isInitialized = true;
      return true;
    } catch {
      this.isInitialized = true;
      return true;
    }
  }

  private setupListeners() {
    if (this.listenersRegistered || !Capacitor.isNativePlatform()) return;
    try {
      AdMob.addListener(BannerAdPluginEvents.Loaded, () => {
        this.isBannerShowing = true;
        this.lastBannerStatus = { status: "loaded", message: "Ad loaded successfully", timestamp: new Date().toLocaleTimeString() };
      });

      AdMob.addListener(BannerAdPluginEvents.FailedToLoad, (err) => {
        const errDesc = err?.message || JSON.stringify(err) || "No fill / network error";
        this.lastBannerStatus = { status: "error", message: errDesc, timestamp: new Date().toLocaleTimeString() };
      });
      this.listenersRegistered = true;
    } catch {
      // Ignore listener setup error on non-native environments
    }
  }

  /**
   * Shows a Banner Ad at the bottom center of the screen
   */
  async showBottomBanner(forceTestMode?: boolean): Promise<{ success: boolean; message: string }> {
    try {
      if (!this.isInitialized) {
        await this.initialize();
      }

      const useTesting = forceTestMode !== undefined ? forceTestMode : admobConfig.isTestMode;

      if (!Capacitor.isNativePlatform()) {
        this.isBannerShowing = true;
        this.lastBannerStatus = { status: "loaded", message: "Web Preview mode (Native AdMob requires Android APK/AAB)", timestamp: new Date().toLocaleTimeString() };
        return { success: true, message: "Web Preview Active (Native AdMob runs on Android/Capacitor build)" };
      }

      if (this.isBannerShowing) {
        return { success: true, message: "Banner already displaying continuously" };
      }

      this.lastBannerStatus = { status: "loading", message: "Requesting AdMob ad...", timestamp: new Date().toLocaleTimeString() };

      const options: BannerAdOptions = {
        adId: useTesting
          ? admobConfig.testBannerUnitId
          : admobConfig.bannerAdUnitId,
        adSize: BannerAdSize.BANNER,
        position: BannerAdPosition.BOTTOM_CENTER,
        margin: 0,
        isTesting: useTesting,
      };

      await AdMob.showBanner(options);
      this.isBannerShowing = true;
      return { success: true, message: "Banner request sent to Google AdMob" };
    } catch (error: any) {
      const msg = error?.message || String(error);
      this.lastBannerStatus = { status: "error", message: msg, timestamp: new Date().toLocaleTimeString() };
      return { success: false, message: msg };
    }
  }

  /**
   * Hides the bottom banner ad
   */
  async hideBanner(): Promise<void> {
    try {
      if (Capacitor.isNativePlatform() && this.isBannerShowing) {
        await AdMob.hideBanner();
      }
      this.isBannerShowing = false;
    } catch {
      // Ignore hideBanner error
    }
  }

  /**
   * Completely removes the banner ad from view
   */
  async removeBanner(): Promise<void> {
    try {
      if (Capacitor.isNativePlatform()) {
        await AdMob.removeBanner();
      }
      this.isBannerShowing = false;
    } catch {
      // Ignore removeBanner error
    }
  }

  /**
   * Shows an Interstitial ad
   */
  async showInterstitial(forceTest?: boolean): Promise<{ success: boolean; message: string }> {
    if (this.isShowingInterstitial) {
      return { success: false, message: "Interstitial already in progress" };
    }
    this.isShowingInterstitial = true;
    try {
      if (!this.isInitialized) await this.initialize();

      const useTesting = forceTest !== undefined ? forceTest : admobConfig.isTestMode;
      const adId = useTesting
        ? "ca-app-pub-3940256099942544/1033173712"
        : admobConfig.interstitialAdUnitId;

      if (Capacitor.isNativePlatform()) {
        this.lastInterstitialStatus = { status: "loading", message: "Preparing Interstitial...", timestamp: new Date().toLocaleTimeString() };
        await AdMob.prepareInterstitial({
          adId,
          isTesting: useTesting,
        });
        await AdMob.showInterstitial();
        this.lastInterstitialAt = Date.now();
        this.lastInterstitialStatus = { status: "loaded", message: "Interstitial displayed", timestamp: new Date().toLocaleTimeString() };
        return { success: true, message: "Interstitial displayed successfully" };
      } else {
        return { success: true, message: "Web Preview: Interstitial is only presented natively on Android device." };
      }
    } catch (error: any) {
      const msg = error?.message || String(error);
      this.lastInterstitialStatus = { status: "error", message: msg, timestamp: new Date().toLocaleTimeString() };
      return { success: false, message: msg };
    } finally {
      this.isShowingInterstitial = false;
    }
  }

  /**
   * Policy-safe Interstitial trigger:
   * - Never fires within first 30 seconds of app launch
   * - Enforces a minimum 2.5-minute cooldown between full-screen ads
   */
  async showInterstitialWithCooldown(minIntervalMs: number = 150_000): Promise<boolean> {
    if (!Capacitor.isNativePlatform() || this.isShowingInterstitial) {
      return false;
    }

    const now = Date.now();
    if (now - this.appStartedAt < 30_000) {
      return false;
    }
    if (this.lastInterstitialAt > 0 && now - this.lastInterstitialAt < minIntervalMs) {
      return false;
    }

    this.isShowingInterstitial = true;
    try {
      const res = await this.showInterstitial();
      if (res.success) {
        this.lastInterstitialAt = Date.now();
      }
      return res.success;
    } finally {
      this.isShowingInterstitial = false;
    }
  }

  /**
   * Shows a Rewarded Video ad with clean listener lifecycle management
   */
  async showRewardVideo(onRewarded?: () => void, forceTest?: boolean): Promise<{ success: boolean; message: string }> {
    const handles: PluginListenerHandle[] = [];
    const cleanupListeners = async () => {
      await Promise.all(handles.map((h) => h.remove().catch(() => {})));
    };

    try {
      if (!this.isInitialized) await this.initialize();

      const useTesting = forceTest !== undefined ? forceTest : admobConfig.isTestMode;
      const adId = useTesting
        ? "ca-app-pub-3940256099942544/5224354917"
        : admobConfig.rewardedAdUnitId;

      if (Capacitor.isNativePlatform()) {
        let rewardTriggered = false;

        if (onRewarded) {
          const rewardHandle = await AdMob.addListener(RewardAdPluginEvents.Rewarded, () => {
            if (!rewardTriggered) {
              rewardTriggered = true;
              onRewarded();
            }
          });
          handles.push(rewardHandle);

          const dismissedHandle = await AdMob.addListener(RewardAdPluginEvents.Dismissed, () => {
            cleanupListeners();
          });
          handles.push(dismissedHandle);
        }

        await AdMob.prepareRewardVideoAd({
          adId,
          isTesting: useTesting,
        });
        await AdMob.showRewardVideoAd();

        if (!onRewarded) {
          await cleanupListeners();
        }
        return { success: true, message: "Rewarded video shown" };
      } else {
        if (onRewarded) onRewarded();
        return { success: true, message: "Web Preview: Rewarded action granted directly." };
      }
    } catch (error: any) {
      await cleanupListeners();
      const msg = error?.message || String(error);
      return { success: false, message: msg };
    }
  }

  /**
   * Returns current diagnostic status for debugging
   */
  getDiagnosticInfo() {
    return {
      isNative: Capacitor.isNativePlatform(),
      platform: Capacitor.getPlatform(),
      isInitialized: this.isInitialized,
      isBannerShowing: this.isBannerShowing,
      lastBannerStatus: this.lastBannerStatus,
      lastInterstitialStatus: this.lastInterstitialStatus,
      config: admobConfig,
    };
  }
}

export const nativeAdMob = new NativeAdMobService();
