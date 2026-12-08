import { Check, Clock, PackageCheck, ShieldCheck, Truck, XCircle } from 'lucide-react';
import { motion } from 'motion/react';
import { OrderStatus } from '../types';

export const ORDER_TRACK_STEPS = [
  {
    status: 'Pending',
    label: 'Pending',
    hint: 'Order received',
    icon: Clock,
  },
  {
    status: 'Confirmed',
    label: 'Confirmed',
    hint: 'Verified & packed',
    icon: ShieldCheck,
  },
  {
    status: 'Dispatched via Truck',
    label: 'Dispatched via Truck',
    hint: 'En route to site',
    icon: Truck,
  },
  {
    status: 'Delivered',
    label: 'Delivered',
    hint: 'Unloaded at site',
    icon: PackageCheck,
  },
] as const;

interface AnimatedOrderTrackerProps {
  orderStatus: OrderStatus;
  deliveryNotes?: string;
}

export function AnimatedOrderTracker({
  orderStatus,
  deliveryNotes,
}: AnimatedOrderTrackerProps) {
  if (orderStatus === 'Cancelled') {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50/70 px-4 py-3 flex items-center gap-2.5 text-xs font-semibold text-red-700">
        <XCircle className="w-4 h-4 shrink-0" />
        <span>Order Cancelled</span>
      </div>
    );
  }

  const rawIndex = ORDER_TRACK_STEPS.findIndex((s) => s.status === orderStatus);
  const currentStepIndex = rawIndex >= 0 ? rawIndex : 0;
  const progressPercent = (currentStepIndex / (ORDER_TRACK_STEPS.length - 1)) * 100;
  const isMovingStage = currentStepIndex > 0 && currentStepIndex < ORDER_TRACK_STEPS.length - 1;

  const statusHeadline =
    orderStatus === 'Pending'
      ? 'Waiting for Bahrain dispatch confirmation'
      : orderStatus === 'Confirmed'
        ? 'Order confirmed — truck moving forward for dispatch'
        : orderStatus === 'Dispatched via Truck'
          ? 'Crane / flatbed truck is on the road to your site'
          : 'Materials delivered to your Bahrain site';

  return (
    <div className="rounded-2xl border border-slate-200 bg-gradient-to-br from-slate-50 via-white to-blue-50/50 p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span
            className={`w-2 h-2 rounded-full ${
              orderStatus === 'Delivered'
                ? 'bg-emerald-500'
                : 'bg-[#2563EB] animate-pulse'
            }`}
          />
          <p className="text-xs font-semibold text-[#0F172A]">{statusHeadline}</p>
        </div>
        {deliveryNotes && (
          <span className="text-[11px] font-medium text-[#1D4ED8] bg-blue-50 border border-blue-200 px-2.5 py-0.5 rounded-md">
            Dispatch Note: {deliveryNotes}
          </span>
        )}
      </div>

      {/* Animated Highway Route & Moving Delivery Truck */}
      <div className="relative pt-11 pb-1">
        {/* Track + Moving Truck aligned to column centers (12.5% -> 87.5%) */}
        <div className="relative mx-[12.5%]">
          {/* Animated Delivery Truck gliding from Pending -> Confirmed -> Dispatched -> Delivered */}
          <motion.div
            className="absolute -top-11 -translate-x-1/2 z-20 pointer-events-none"
            initial={{ left: '0%' }}
            animate={{ left: `${progressPercent}%` }}
            transition={{ duration: 1.35, ease: [0.22, 1, 0.36, 1] }}
          >
            <motion.div
              animate={
                isMovingStage || currentStepIndex === 0
                  ? { y: [0, -2, 0] }
                  : { y: 0 }
              }
              transition={{
                repeat: isMovingStage || currentStepIndex === 0 ? Infinity : 0,
                duration: 0.75,
                ease: 'easeInOut',
              }}
              className="flex flex-col items-center"
            >
              <div
                className={`px-2.5 py-1 rounded-xl shadow-md border flex items-center gap-1.5 ${
                  orderStatus === 'Delivered'
                    ? 'bg-emerald-600 border-emerald-500 text-white'
                    : 'bg-[#0F172A] border-[#2563EB] text-white'
                }`}
              >
                {currentStepIndex > 0 && currentStepIndex < 3 && (
                  <motion.span
                    aria-hidden="true"
                    animate={{ opacity: [0.3, 1, 0.3], x: [-2, 0, -2] }}
                    transition={{ repeat: Infinity, duration: 0.9 }}
                    className="text-[10px] font-mono text-sky-300 leading-none"
                  >
                    »
                  </motion.span>
                )}
                <svg
                  viewBox="0 0 36 22"
                  fill="none"
                  className="w-7 h-4 shrink-0"
                  aria-hidden="true"
                >
                  <rect
                    x="1"
                    y="3"
                    width="20"
                    height="12"
                    rx="2"
                    fill="#38BDF8"
                  />
                  <path
                    d="M21 6h7.5L33 11.2V15H21V6z"
                    fill="#FFFFFF"
                  />
                  <path
                    d="M23 7.5h4.5l3 3.5H23V7.5z"
                    fill="#1E3A8A"
                  />
                  <rect x="1" y="15" width="33" height="2" rx="1" fill="#94A3B8" />
                  <circle cx="8" cy="18" r="2.8" fill="#020617" stroke="#E2E8F0" strokeWidth="1.2" />
                  <circle cx="27" cy="18" r="2.8" fill="#020617" stroke="#E2E8F0" strokeWidth="1.2" />
                </svg>
              </div>
              <div
                className={`w-0 h-0 border-l-[5px] border-r-[5px] border-t-[5px] border-l-transparent border-r-transparent ${
                  orderStatus === 'Delivered' ? 'border-t-emerald-600' : 'border-t-[#0F172A]'
                }`}
              />
            </motion.div>
          </motion.div>

          {/* Track Background & Dashed Road Markings */}
          <div className="relative h-2.5 rounded-full bg-slate-200 overflow-hidden">
            <motion.div
              className="h-full rounded-full bg-gradient-to-r from-[#1E3A8A] via-[#2563EB] to-[#0EA5E9]"
              initial={{ width: '0%' }}
              animate={{ width: `${progressPercent}%` }}
              transition={{ duration: 1.35, ease: [0.22, 1, 0.36, 1] }}
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 opacity-30 bg-[repeating-linear-gradient(90deg,transparent,transparent_8px,#ffffff_8px,#ffffff_14px)]"
            />
          </div>
        </div>

        {/* Step Nodes */}
        <div className="relative -mt-[17px] grid grid-cols-4">
          {ORDER_TRACK_STEPS.map((step, idx) => {
            const completed = idx < currentStepIndex;
            const active = idx === currentStepIndex;
            const StepIcon = step.icon;

            return (
              <div key={step.status} className="flex flex-col items-center text-center">
                <motion.div
                  initial={false}
                  animate={{
                    scale: active ? 1.12 : 1,
                  }}
                  transition={{ type: 'spring', stiffness: 300, damping: 20 }}
                  className={`relative z-10 w-6 h-6 rounded-full border-2 flex items-center justify-center transition-colors ${
                    completed
                      ? 'bg-[#1D4ED8] border-[#1D4ED8] text-white'
                      : active
                        ? 'bg-white border-[#2563EB] text-[#1D4ED8] shadow-sm ring-4 ring-blue-500/20'
                        : 'bg-white border-slate-300 text-slate-300'
                  }`}
                >
                  {completed ? (
                    <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                  ) : (
                    <StepIcon className="w-3 h-3" />
                  )}
                </motion.div>

                <p
                  className={`mt-2 text-[11px] sm:text-xs leading-tight ${
                    completed || active
                      ? 'font-semibold text-[#0F172A]'
                      : 'font-medium text-slate-400'
                  }`}
                >
                  {step.label}
                </p>
                <p
                  className={`hidden sm:block text-[10px] mt-0.5 ${
                    active ? 'text-[#1D4ED8] font-medium' : 'text-slate-400'
                  }`}
                >
                  {step.hint}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
