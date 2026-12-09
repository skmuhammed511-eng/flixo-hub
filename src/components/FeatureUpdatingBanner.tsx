import { Wrench } from 'lucide-react';

interface FeatureUpdatingBannerProps {
  featureName: string;
  compact?: boolean;
}

export function FeatureUpdatingBanner({
  featureName,
  compact = false,
}: FeatureUpdatingBannerProps) {
  return (
    <div
      role="status"
      className={`rounded-2xl border border-amber-400/25 bg-amber-500/10 text-center ${
        compact ? 'p-4' : 'mx-auto my-8 max-w-xl p-8'
      }`}
    >
      <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl border border-amber-400/30 bg-amber-500/15 text-amber-300">
        <Wrench className="h-5 w-5" />
      </div>
      <h2 className="mt-3 font-display text-base font-bold text-white">
        {featureName} — Updating in Progress (আপডেটিং চলছে)
      </h2>
      <p className="mt-1.5 text-xs leading-relaxed text-zinc-300 sm:text-sm">
        এই অপশনটি এখন আপডেট করা হচ্ছে। আপনার আগের আপলোড করা সব ভিডিও, ফটো, পোস্ট ও চ্যানেলের তথ্য সম্পূর্ণ সুরক্ষিত আছে। কিছুক্ষণ পর আবার চেষ্টা করুন।
      </p>
    </div>
  );
}
