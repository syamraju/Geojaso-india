"use client";

import { motion, useReducedMotion } from "motion/react";
import { useState, useEffect } from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

/* ======================== Types ========================================== */

export interface StageItem {
  readonly id: string;
  readonly text: string;
  readonly completed: boolean;
  readonly icon: React.ReactNode;
}

export interface Stage {
  readonly title: string;
  readonly status: "completed" | "in-progress" | "todo";
  readonly items: readonly StageItem[];
}

export interface ThemeColors {
  readonly outerGradient?: { readonly from: string; readonly to: string };
  readonly headerText?: string;
  readonly percentageText?: string;
  readonly cardBackground?: string;
  readonly dividerColor?: string;
  readonly stageTitle?: string;
  readonly completedBadge?: { readonly background: string; readonly text: string };
  readonly inProgressBadge?: { readonly background: string; readonly text: string };
  readonly todoBadge?: { readonly background: string; readonly text: string };
  readonly completedIcon?: { readonly background: string; readonly text: string };
  readonly completedText?: string;
  readonly pendingIcon?: string;
  readonly pendingText?: string;
  readonly button?: { readonly background: string; readonly hover: string; readonly text: string };
}

export interface OnboardingStagesProps {
  readonly className?: string;
  readonly enableAnimations?: boolean;
  readonly onButtonClick?: () => void;
  readonly title?: string;
  readonly percentage?: number;
  readonly buttonText?: string;
  readonly buttonIcon?: React.ReactNode;
  readonly theme?: "blue" | "purple" | "green" | "orange" | "custom";
  readonly customColors?: ThemeColors;
  readonly animationDuration?: number;
  readonly staggerDelay?: number;
  readonly variant?: "default" | "compact" | "expanded";
  readonly showPercentage?: boolean;
  readonly rounded?: "sm" | "md" | "lg" | "xl";
  readonly stages?: readonly Stage[];
  readonly footer?: React.ReactNode;
}

/* ======================== Themes ======================================== */

const themes: Record<string, ThemeColors> = {
  blue: {
    outerGradient: { from: "from-blue-100", to: "to-purple-100" },
    headerText: "text-blue-800",
    percentageText: "text-blue-800",
    cardBackground: "bg-white",
    dividerColor: "bg-black/[0.06]",
    stageTitle: "text-foreground",
    completedBadge: { background: "bg-green-100", text: "text-green-700" },
    inProgressBadge: { background: "bg-blue-100", text: "text-blue-700" },
    todoBadge: { background: "bg-secondary", text: "text-foreground/50" },
    completedIcon: { background: "bg-emerald-500", text: "text-white" },
    completedText: "text-foreground",
    pendingIcon: "text-foreground/50",
    pendingText: "text-foreground/50",
    button: { background: "bg-blue-600", hover: "hover:bg-blue-700", text: "text-white" },
  },
  purple: {
    outerGradient: { from: "from-purple-100", to: "to-pink-100" },
    headerText: "text-purple-800",
    percentageText: "text-purple-800",
    cardBackground: "bg-white",
    dividerColor: "bg-black/[0.06]",
    stageTitle: "text-foreground",
    completedBadge: { background: "bg-green-100", text: "text-green-700" },
    inProgressBadge: { background: "bg-purple-100", text: "text-purple-700" },
    todoBadge: { background: "bg-secondary", text: "text-foreground/50" },
    completedIcon: { background: "bg-emerald-500", text: "text-white" },
    completedText: "text-foreground",
    pendingIcon: "text-foreground/50",
    pendingText: "text-foreground/50",
    button: { background: "bg-purple-600", hover: "hover:bg-purple-700", text: "text-white" },
  },
  green: {
    outerGradient: { from: "from-emerald-100", to: "to-teal-100" },
    headerText: "text-emerald-800",
    percentageText: "text-emerald-800",
    cardBackground: "bg-white",
    dividerColor: "bg-black/[0.06]",
    stageTitle: "text-foreground",
    completedBadge: { background: "bg-emerald-100", text: "text-emerald-700" },
    inProgressBadge: { background: "bg-teal-100", text: "text-teal-700" },
    todoBadge: { background: "bg-secondary", text: "text-foreground/50" },
    completedIcon: { background: "bg-emerald-500", text: "text-white" },
    completedText: "text-foreground",
    pendingIcon: "text-foreground/50",
    pendingText: "text-foreground/50",
    button: { background: "bg-emerald-600", hover: "hover:bg-emerald-700", text: "text-white" },
  },
  orange: {
    outerGradient: { from: "from-orange-100", to: "to-amber-100" },
    headerText: "text-orange-800",
    percentageText: "text-orange-800",
    cardBackground: "bg-white",
    dividerColor: "bg-black/[0.06]",
    stageTitle: "text-foreground",
    completedBadge: { background: "bg-green-100", text: "text-green-700" },
    inProgressBadge: { background: "bg-orange-100", text: "text-orange-700" },
    todoBadge: { background: "bg-secondary", text: "text-foreground/50" },
    completedIcon: { background: "bg-emerald-500", text: "text-white" },
    completedText: "text-foreground",
    pendingIcon: "text-foreground/50",
    pendingText: "text-foreground/50",
    button: { background: "bg-orange-600", hover: "hover:bg-orange-700", text: "text-white" },
  },
};

/* ======================== Component ====================================== */

export function OnboardingStages({
  className,
  enableAnimations = true,
  onButtonClick,
  title = "ONBOARDING",
  percentage = 40,
  buttonText = "Let's Go",
  buttonIcon,
  theme = "blue",
  customColors,
  animationDuration = 1500,
  staggerDelay = 0.12,
  variant = "default",
  showPercentage = true,
  rounded = "xl",
  stages,
  footer,
}: OnboardingStagesProps) {
  const [displayPercentage, setDisplayPercentage] = useState(0);
  const shouldReduceMotion = useReducedMotion();

  const themeColors = customColors ?? themes[theme] ?? themes.blue;

  const variantStyles = {
    compact: "p-0.5",
    default: "p-1",
    expanded: "p-2",
  };

  const roundedStyles = {
    sm: "rounded-lg",
    md: "rounded-xl",
    lg: "rounded-2xl",
    xl: "rounded-3xl",
  };

  // Animate percentage counter
  useEffect(() => {
    if (!enableAnimations || shouldReduceMotion) {
      setDisplayPercentage(percentage);
      return;
    }

    const startTime = Date.now();
    const animateCounter = () => {
      const elapsed = Date.now() - startTime;
      const progress = Math.min(elapsed / animationDuration, 1);
      const easeOut = 1 - Math.pow(1 - progress, 2.5);
      setDisplayPercentage(Math.round(easeOut * percentage));
      if (progress < 1) requestAnimationFrame(animateCounter);
    };

    const timeout = setTimeout(animateCounter, 800);
    return () => clearTimeout(timeout);
  }, [enableAnimations, shouldReduceMotion, percentage, animationDuration]);

  const shouldAnimate = enableAnimations && !shouldReduceMotion;

  /* Animation variants */
  const containerVariants = {
    hidden: { opacity: 0, y: 30, scale: 0.92 },
    visible: {
      opacity: 1, y: 0, scale: 1,
      transition: { type: "spring", stiffness: 280, damping: 32, mass: 0.9, staggerChildren: staggerDelay, delayChildren: 0.15 },
    },
  };

  const headerVariants = {
    hidden: { opacity: 0, x: -30, scale: 0.9 },
    visible: {
      opacity: 1, x: 0, scale: 1,
      transition: { type: "spring", stiffness: 350, damping: 28, mass: 0.7 },
    },
  };

  const itemVariants = {
    hidden: { opacity: 0, x: -25, scale: 0.95, filter: "blur(4px)" },
    visible: {
      opacity: 1, x: 0, scale: 1, filter: "blur(0px)",
      transition: { type: "spring", stiffness: 400, damping: 28, mass: 0.6 },
    },
  };

  const stageContainerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: { staggerChildren: staggerDelay * 0.8, delayChildren: 0.1 },
    },
  };

  const iconVariants = {
    hidden: { scale: 0, rotate: -180, opacity: 0 },
    visible: {
      scale: 1, rotate: 0, opacity: 1,
      transition: { type: "spring", stiffness: 500, damping: 22, mass: 0.5 },
    },
  };

  const buttonVariants = {
    hidden: { opacity: 0, y: 25, scale: 0.95 },
    visible: {
      opacity: 1, y: 0, scale: 1,
      transition: { type: "spring", stiffness: 300, damping: 30, mass: 0.8, delay: 1.2 },
    },
  };

  const percentageVariants = {
    hidden: { scale: 0, opacity: 0, rotate: -10 },
    visible: {
      scale: 1, opacity: 1, rotate: 0,
      transition: { type: "spring", stiffness: 400, damping: 20, mass: 0.6, delay: 0.6 },
    },
  };

  function getBadgeForStatus(status: "completed" | "in-progress" | "todo") {
    if (status === "completed") {
      return { colors: themeColors.completedBadge, label: "Completed" };
    }
    if (status === "in-progress") {
      return { colors: themeColors.inProgressBadge, label: "In Progress" };
    }
    return { colors: themeColors.todoBadge, label: "To Do" };
  }

  return (
    <motion.div
      className={cn("relative", className)}
      initial={shouldAnimate ? "hidden" : "visible"}
      animate="visible"
      variants={shouldAnimate ? containerVariants as Record<string, unknown> : undefined}
    >
      <div className={cn(
        variantStyles[variant],
        `bg-gradient-to-br ${themeColors.outerGradient?.from} ${themeColors.outerGradient?.to}`,
        roundedStyles[rounded],
        "shadow-lg",
      )}>
        {/* Header */}
        <motion.div
          className="flex items-center justify-between px-4 py-2"
          variants={shouldAnimate ? headerVariants as Record<string, unknown> : undefined}
        >
          <h1 className={cn("text-md font-semibold tracking-wide", themeColors.headerText)}>
            {title}
          </h1>
          {showPercentage && (
            <motion.div
              className={cn("text-md font-bold", themeColors.percentageText)}
              variants={shouldAnimate ? percentageVariants : {}}
            >
              {displayPercentage}%
            </motion.div>
          )}
        </motion.div>

        {/* Inner card */}
        <motion.div
          className={cn(
            themeColors.cardBackground,
            variant === "compact" ? "rounded-lg" : "rounded-2xl",
            "overflow-hidden",
          )}
          variants={shouldAnimate ? itemVariants : {}}
        >
          <div className={cn(
            variant === "compact" ? "p-4 pt-3" : variant === "expanded" ? "p-10 pt-8" : "p-8 pt-6",
          )}>
            {/* Dynamic stages */}
            {stages?.map((stage, stageIdx) => {
              const badge = getBadgeForStatus(stage.status);
              return (
                <div key={stageIdx}>
                  <motion.div
                    className={stageIdx < (stages.length - 1) ? "mb-8" : "mb-8"}
                    variants={shouldAnimate ? stageContainerVariants : {}}
                  >
                    <motion.div
                      className="flex items-center justify-between mb-6"
                      variants={shouldAnimate ? itemVariants : {}}
                    >
                      <h2 className={cn("text-lg font-semibold", themeColors.stageTitle)}>
                        {stage.title}
                      </h2>
                      <span className={cn(
                        "px-3 py-1 text-sm font-medium rounded-full",
                        badge.colors?.background,
                        badge.colors?.text,
                      )}>
                        {badge.label}
                      </span>
                    </motion.div>

                    <motion.div
                      className="space-y-4"
                      variants={shouldAnimate ? stageContainerVariants : {}}
                    >
                      {stage.items.map((item, itemIdx) => (
                        <motion.div
                          key={item.id}
                          className="flex items-center space-x-3"
                          variants={shouldAnimate ? itemVariants : {}}
                          custom={itemIdx}
                        >
                          {item.completed ? (
                            <motion.div
                              className={cn(
                                "flex items-center justify-center w-6 h-6 rounded-full shrink-0",
                                themeColors.completedIcon?.background,
                                themeColors.completedIcon?.text,
                              )}
                              variants={shouldAnimate ? iconVariants : {}}
                              whileHover={shouldAnimate ? {
                                scale: 1.15, rotate: 10,
                                transition: { type: "spring", stiffness: 500, damping: 20 },
                              } : {}}
                            >
                              <Check className="w-3 h-3" />
                            </motion.div>
                          ) : (
                            <motion.div
                              className={cn("shrink-0", themeColors.pendingIcon)}
                              variants={shouldAnimate ? iconVariants : {}}
                              whileHover={shouldAnimate ? {
                                scale: 1.1, x: 2,
                                transition: { type: "spring", stiffness: 400, damping: 25 },
                              } : {}}
                            >
                              {item.icon}
                            </motion.div>
                          )}
                          <span className={cn(
                            "font-medium",
                            item.completed ? themeColors.completedText : themeColors.pendingText,
                          )}>
                            {item.text}
                          </span>
                        </motion.div>
                      ))}
                    </motion.div>
                  </motion.div>

                  {/* Divider between stages */}
                  {stageIdx < stages.length - 1 && (
                    <motion.div
                      className={cn("h-px mb-8", themeColors.dividerColor)}
                      variants={shouldAnimate ? itemVariants : {}}
                    />
                  )}
                </div>
              );
            })}

            {/* Action button */}
            <motion.button
              className={cn(
                "w-full cursor-pointer font-semibold py-4 px-6 rounded-2xl transition-all duration-200 flex items-center justify-center gap-2",
                themeColors.button?.background,
                themeColors.button?.hover,
                themeColors.button?.text,
                "transform-gpu",
              )}
              variants={shouldAnimate ? buttonVariants : {}}
              whileHover={shouldAnimate ? {
                scale: 1.02, y: -3,
                boxShadow: "0 10px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.1)",
                transition: { type: "spring", stiffness: 400, damping: 20 },
              } : {}}
              whileTap={shouldAnimate ? { scale: 0.98, y: -1 } : {}}
              onClick={onButtonClick}
            >
              {buttonIcon}
              {buttonText}
            </motion.button>

            {/* Optional footer content */}
            {footer && (
              <motion.div
                className="mt-4"
                variants={shouldAnimate ? itemVariants : {}}
              >
                {footer}
              </motion.div>
            )}
          </div>
        </motion.div>
      </div>
    </motion.div>
  );
}
