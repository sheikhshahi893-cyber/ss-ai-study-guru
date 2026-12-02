import React, { useEffect, useRef } from "react";
import { Capacitor } from "@capacitor/core";
import { nativeAdMob } from "../services/admobService";

interface AdBannerProps {
  className?: string;
}

// Track active banner mounts across views so switching between Study App & Company Partnerships keeps the bottom banner continuous without flicker
let activeBannerMounts = 0;

export const AdBanner: React.FC<AdBannerProps> = ({ className = "" }) => {
  const pushedRef = useRef(false);
  const isNative = Capacitor.isNativePlatform();

  useEffect(() => {
    let active = true;
    activeBannerMounts += 1;

    if (isNative) {
      nativeAdMob.initialize().then(() => {
        if (active) {
          nativeAdMob.showBottomBanner().catch(() => {});
        }
      });
    } else if (!pushedRef.current) {
      pushedRef.current = true;
      try {
        if (typeof window !== "undefined") {
          ((window as any).adsbygoogle = (window as any).adsbygoogle || []).push({});
        }
      } catch {
        // Ignore AdSense initialization errors in restricted preview/offline frames
      }
    }

    return () => {
      active = false;
      activeBannerMounts = Math.max(0, activeBannerMounts - 1);
      if (isNative) {
        setTimeout(() => {
          if (activeBannerMounts === 0) {
            nativeAdMob.hideBanner().catch(() => {});
          }
        }, 120);
      }
    };
  }, [isNative]);

  if (isNative) {
    // Reserve clean bottom breathing room for the continuous native Android AdMob banner
    return <div className="h-14 w-full shrink-0" aria-hidden="true" />;
  }

  return (
    <div className={`w-full max-w-4xl mx-auto px-3 sm:px-4 pb-2 ${className}`}>
      <ins
        className="adsbygoogle block w-full text-center overflow-hidden rounded-xl"
        style={{ display: "block" }}
        data-ad-client="ca-pub-4927952652296520"
        data-ad-slot="9767912440"
        data-ad-format="auto"
        data-full-width-responsive="true"
      />
    </div>
  );
};

export default AdBanner;
