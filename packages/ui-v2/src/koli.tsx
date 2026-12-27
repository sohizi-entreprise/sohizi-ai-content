import { useId } from "react"
import { cn } from "./lib/utils"

export type KoliState =
  | "Idle"
  | "Thinking"
  | "Working"
  | "Speaking"
  | "Happy"
  | "Asking"
  | "Worried"
  | "Sleeping"
  | "Blink"

export const KOLI_STATES: Array<KoliState> = [
  "Idle",
  "Thinking",
  "Working",
  "Speaking",
  "Happy",
  "Asking",
  "Worried",
  "Sleeping",
  "Blink",
]

export interface KoliProps {
  className?: string
  state?: KoliState
  size?: number
}

export function Koli({ className, state = "Idle", size = 32 }: KoliProps) {
  const uid = useId().replace(/:/g, "")

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 240 240"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("shrink-0 select-none", className)}
      aria-label={`Koli (${state})`}
    >
      <g>
        {/* Crest feathers */}
        <path
          d="M83 59C79.8 45.9 72.4 33.4 61.1 23.4C46.8 11 36.8 9.8 34 16C30.2 27.8 33 43.4 43.6 55.9L59.8 69L83 59Z"
          fill="#D9FB52"
        />
        <path
          d="M34 16C30.2 27.8 33 43.4 44.2 55.9C50.5 58.4 56.1 62.7 59.8 67.7L63 65.5C53.6 46.5 36.8 37.2 34 16Z"
          fill="#AECB38"
        />
        <path
          d="M59.8 69C46.8 52.8 19.3 45 12.5 50.3C10 55.9 19.3 74.6 36.8 83.3L59.8 69Z"
          fill="#D9FB52"
        />
        <path
          d="M12.2 52.1C12.5 60.5 22.5 75.8 36.8 83.3C43.6 77.1 49.9 72.4 56.1 69.3C36.8 71.5 19.3 64.6 12.2 52.1Z"
          fill="#AECB38"
        />

        {/* Body */}
        <path
          d="M13.7 137C13.7 87.7 52.4 55.6 105.4 55.6C154 55.6 179.5 90.2 179.5 137.6C179.5 170 164.6 190 137.8 203C122.8 209.9 107.2 212.7 92 212.7C46.8 212.7 13.7 180.6 13.7 137Z"
          fill="#D9FB52"
        />

        {/* Highlights */}
        <path
          d="M130.3 67.4C140.3 65.2 152.7 80.8 150.2 91.7C148.4 99.5 140.9 99.5 138.4 93.3C135.3 85.5 130.9 81.4 126.6 75.2C124.1 71.5 126.6 68.3 130.3 67.4Z"
          fill="white"
          fillOpacity="0.92"
        />
        <path
          d="M156.5 83.9C160.8 82.1 165.8 91.4 164.3 97C162.7 101.4 159 100.1 157.7 95.8C156.5 91.4 152.7 86.4 156.5 83.9Z"
          fill="white"
          fillOpacity="0.9"
        />

        {/* Eyes by state */}
        {state === "Happy" ? (
          <>
            <path
              d="M68 152C80.5 132.9 93 132.9 105.5 152"
              stroke="#15130F"
              strokeWidth="6.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M151.5 137.7C157.3 122.7 163.2 122.7 169 137.7"
              stroke="#15130F"
              strokeWidth="5.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <ellipse
              cx="66"
              cy="178"
              rx="11.8"
              ry="6.2"
              fill="#FF7A1A"
              fillOpacity="0.45"
            />
          </>
        ) : state === "Sleeping" ? (
          <>
            <path
              d="M73.3 141C83.5 152.3 95.2 154.2 108.4 146.6"
              stroke="#15130F"
              strokeWidth="6.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M157.2 141.1C161.7 148.9 167.2 149.8 173.8 143.7"
              stroke="#15130F"
              strokeWidth="5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M195.1 75.4H211.3L195.1 96H211.3"
              stroke="#8F8780"
              strokeWidth="5.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M215.1 38H234.4L215.1 63H234.4"
              stroke="#8F8780"
              strokeWidth="5.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </>
        ) : state === "Blink" ? (
          <>
            <path
              d="M68 145C80.3 147.9 92.5 147.9 104.8 145"
              stroke="#15130F"
              strokeWidth="5.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M151.5 131.3C157.1 133.4 162.8 133.4 168.4 131.3"
              stroke="#15130F"
              strokeWidth="4.7"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </>
        ) : (
          <>
            <ellipse cx="91.6" cy="143.2" rx="19" ry="23" fill="#15130F" />
            <ellipse
              cx="97.8"
              cy="133.5"
              rx="5.6"
              ry="8.3"
              transform="rotate(-18 97.8 133.5)"
              fill="white"
            />
            <ellipse cx="165.5" cy="129.2" rx="9" ry="18.4" fill="#15130F" />
            <ellipse
              cx="168.4"
              cy="121.2"
              rx="2.6"
              ry="6.6"
              transform="rotate(-18 168.4 121.2)"
              fill="white"
            />
          </>
        )}

        {/* Eyebrows / State accents */}
        {state === "Thinking" && (
          <>
            <path
              d="M68.8 109.8C80.1 103 92 101.5 104.7 105.4"
              stroke="#15130F"
              strokeWidth="4.7"
              strokeLinecap="round"
            />
            <path
              d="M151.9 91.4C157.9 87.3 164.3 86.5 171.1 89.1"
              stroke="#15130F"
              strokeWidth="4.1"
              strokeLinecap="round"
            />
            <circle cx="200.1" cy="90.4" r="6.2" fill="#FF8420" />
            <circle cx="214.4" cy="69.2" r="8.7" fill="#FFA53A" />
            <circle cx="224.4" cy="40.5" r="11.8" fill="#FFC24B" />
          </>
        )}

        {state === "Working" && (
          <>
            <path
              d="M208.8 56.1L215.7 74.8L234.4 81.7L215.7 88.5L208.8 107.2L202 88.5L183.3 81.7L202 74.8L208.8 56.1Z"
              fill="#FF8420"
            />
            <path
              d="M224.4 27.4L228.2 37.4L238.1 41.1L228.2 44.9L224.4 54.9L220.7 44.9L210.7 41.1L220.7 37.4L224.4 27.4Z"
              fill="#FFC24B"
            />
          </>
        )}

        {state === "Asking" && (
          <>
            <path
              d="M207 43C207 26.8 236.3 26.8 236.3 44.3C236.3 58 221.3 58 221.3 71.7"
              stroke="#FFA53A"
              strokeWidth="8.1"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle cx="221.3" cy="87.3" r="5.3" fill="#FFA53A" />
          </>
        )}

        {state === "Worried" && (
          <>
            <path
              d="M73.2 115.6C83.5 107.7 96 104.3 110.6 105.6"
              stroke="#15130F"
              strokeWidth="4.7"
              strokeLinecap="round"
            />
            <path
              d="M160.4 96.2C167.7 97.1 174.4 100.6 180.4 106.8"
              stroke="#15130F"
              strokeWidth="4.1"
              strokeLinecap="round"
            />
          </>
        )}

        {/* Open lower beak when Speaking or Happy */}
        {(state === "Speaking" || state === "Happy") && (
          <path
            d="M134 174C140.2 172.1 162 178.4 194.5 197.1C196.3 198.6 194.5 199.6 192.6 199C171.4 193.3 152.7 190.8 141.5 188.3C134.6 186.5 130.9 176.5 134 174Z"
            fill="#C92A08"
          />
        )}

        {/* Beak */}
        <path
          d="M132.8 158.8C132.8 149.4 141.8 144.8 152.7 147.3C171.4 152.6 193.3 161 208.2 167.5C210.1 169.4 207.6 170.3 205.1 170C183.9 168.1 155.9 162.8 140.3 165.6C135.6 165.9 132.8 163.5 132.8 158.8Z"
          fill={`url(#${uid}-beak)`}
        />
        <path
          d="M147.1 151.3C155.9 149.4 174.6 157.2 188.9 163.2C174.6 161.9 155.9 158.8 147.1 151.3Z"
          fill="#FFF1D6"
          fillOpacity="0.55"
        />
      </g>
      <defs>
        <linearGradient
          id={`${uid}-beak`}
          x1="132.8"
          y1="146.3"
          x2="208.8"
          y2="171.3"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#FF5A14" />
          <stop offset="1" stopColor="#FFC24B" />
        </linearGradient>
      </defs>
    </svg>
  )
}
