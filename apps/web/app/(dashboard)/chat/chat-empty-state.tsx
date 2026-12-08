import type { ReactNode } from "react";
import styles from "./chat-empty-state.module.scss";

type EmptyStateProps = {
  variant: "search" | "conversation";
  title: string;
  description: string;
  children?: ReactNode;
};

export function ChatEmptyState({
  variant,
  title,
  description,
  children,
}: EmptyStateProps) {
  return (
    <div className={styles.state}>
      <svg
        className={styles.illustration}
        viewBox="0 0 320 176"
        aria-hidden="true"
        focusable="false"
      >
        {variant === "search" ? (
          <SearchIllustration />
        ) : (
          <ConversationIllustration />
        )}
      </svg>
      <div
        className={styles.copy}
        role={variant === "search" ? "status" : undefined}
      >
        <h2>{title}</h2>
        <p>{description}</p>
      </div>
      {children}
    </div>
  );
}

function SearchIllustration() {
  return (
    <>
      <path className={styles.desk} d="M31 150h258M52 158h29m161 0h26" />
      <g transform="rotate(-12 121 86)">
        <rect
          className={styles.backPaper}
          x="62"
          y="43"
          width="123"
          height="84"
          rx="12"
        />
        <path className={styles.rule} d="M78 60h43M78 68h25" />
      </g>
      <path
        className={styles.paper}
        d="M91 35h112a12 12 0 0 1 12 12v73a12 12 0 0 1-12 12h-79l-18 12v-12H91a12 12 0 0 1-12-12V47a12 12 0 0 1 12-12Z"
      />
      <rect
        className={styles.neutralFill}
        x="94"
        y="51"
        width="23"
        height="23"
        rx="7"
      />
      <path
        className={styles.rule}
        d="M101 60h9m-9 5h6M128 58h52m-52 9h32M95 109h49"
      />
      <rect
        className={styles.accentWash}
        x="92"
        y="83"
        width="105"
        height="15"
        rx="5"
      />
      <path className={styles.accentRule} d="M100 90.5h52" />
      <g className={styles.lens}>
        <path className={styles.lensHandle} d="m227 112 31 28" />
        <path className={styles.handleInset} d="m234 119 19 17" />
        <circle className={styles.glass} cx="203" cy="87" r="35" />
        <circle className={styles.rim} cx="203" cy="87" r="29" />
        <path className={styles.scan} pathLength="1" d="M177 86h52" />
        <path className={styles.rim} d="M186 70a23 23 0 0 1 12-6" />
      </g>
    </>
  );
}

function ConversationIllustration() {
  return (
    <>
      <path className={styles.desk} d="M31 150h258M52 158h38m150 0h28" />
      <g transform="rotate(-9 114 96)">
        <path
          className={styles.backPaper}
          d="M61 53h105a11 11 0 0 1 11 11v53a11 11 0 0 1-11 11H88l-13 9v-9H61a11 11 0 0 1-11-11V64a11 11 0 0 1 11-11Z"
        />
        <circle className={styles.neutralFill} cx="70" cy="76" r="9" />
        <path className={styles.rule} d="M86 72h37m-37 8h24M63 102h45" />
      </g>
      <path
        className={styles.paper}
        d="M126 30h107a12 12 0 0 1 12 12v68a12 12 0 0 1-12 12h-11v13l-18-13h-78a12 12 0 0 1-12-12V42a12 12 0 0 1 12-12Z"
      />
      <path className={styles.paperDivider} d="M115 64h129" />
      <rect
        className={styles.accentWash}
        x="125"
        y="39"
        width="18"
        height="18"
        rx="6"
      />
      <path className={styles.accentRule} d="M130 46h8m-8 4h5" />
      <path className={styles.rule} d="M152 45h39m-39 6h23" />
      <rect
        className={styles.neutralFill}
        x="126"
        y="74"
        width="48"
        height="15"
        rx="6"
      />
      <rect
        className={styles.accentWash}
        x="165"
        y="96"
        width="61"
        height="16"
        rx="6"
      />
      <g className={styles.typingMarks}>
        <circle cx="185" cy="104" r="2" />
        <circle cx="195" cy="104" r="2" />
        <circle cx="205" cy="104" r="2" />
      </g>
      <path className={styles.flightPath} d="M40 117c-9-28 7-64 45-78" />
      <g className={styles.plane}>
        <path className={styles.planePaper} d="M54 37 108 20 85 64 74 46Z" />
        <path className={styles.planeFold} d="m74 46 34-26-26 32-6 6Z" />
      </g>
    </>
  );
}
