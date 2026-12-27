import { useId } from "react"
import { cn } from "./lib/utils"

export interface ArtifactsEmptyIllustrationProps {
  className?: string
}

export function ArtifactsEmptyIllustration({
  className,
}: ArtifactsEmptyIllustrationProps) {
  const uid = useId().replace(/:/g, "")
  return (
    <svg
      width="184"
      height="92"
      viewBox="0 0 184 92"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("shrink-0", className)}
      aria-hidden="true"
    >
      <g clipPath={`url(#${uid}-clip)`}>
        <path
          d="M92 96C135.078 96 170 84.3594 170 70C170 55.6406 135.078 44 92 44C48.9218 44 14 55.6406 14 70C14 84.3594 48.9218 96 92 96Z"
          fill={`url(#${uid}-p0)`}
        />
        <g>
          <path
            d="M58.8507 19.4932L29.5063 25.7305C25.7247 26.5343 23.3108 30.2514 24.1146 34.033L32.8469 75.1152C33.6507 78.8967 37.3678 81.3106 41.1493 80.5068L70.4937 74.2695C74.2753 73.4657 76.6892 69.7486 75.8854 65.967L67.1531 24.8848C66.3493 21.1033 62.6322 18.6894 58.8507 19.4932Z"
            fill={`url(#${uid}-p1)`}
            stroke="white"
            strokeOpacity="0.12"
          />
          <path
            d="M45.5606 31.5192L32.8447 34.222C32.0344 34.3942 31.5171 35.1908 31.6893 36.0011C31.8616 36.8114 32.6581 37.3287 33.4684 37.1564L46.1843 34.4536C46.9947 34.2814 47.5119 33.4848 47.3397 32.6745C47.1675 31.8642 46.3709 31.3469 45.5606 31.5192Z"
            fill="#FF8A3D"
          />
          <path
            d="M61.1625 36.3816L34.2634 42.0992C33.5882 42.2427 33.1571 42.9065 33.3006 43.5817C33.4442 44.257 34.108 44.6881 34.7832 44.5445L61.6823 38.827C62.3576 38.6834 62.7886 38.0197 62.6451 37.3444C62.5015 36.6691 61.8378 36.2381 61.1625 36.3816Z"
            fill="white"
            fillOpacity="0.22"
          />
          <path
            d="M58.4974 43.0821L35.5109 47.968C34.8356 48.1116 34.4046 48.7754 34.5481 49.4506C34.6916 50.1259 35.3554 50.557 36.0307 50.4134L59.0172 45.5275C59.6924 45.384 60.1235 44.7202 59.98 44.0449C59.8364 43.3697 59.1727 42.9386 58.4974 42.9386Z"
            fill="white"
            fillOpacity="0.22"
          />
          <path
            d="M46.4666 53.8181L37.1742 55.7932C36.4989 55.9368 36.0679 56.6005 36.2114 57.2758C36.3549 57.9511 37.0187 58.3821 37.694 58.2386L46.9864 56.2634C47.6617 56.1199 48.0927 55.4561 47.9492 54.7809C47.8057 54.1056 47.1419 53.6745 46.4666 53.8181Z"
            fill="#FF8A3D"
            fillOpacity="0.7"
          />
        </g>
        <g>
          <path
            d="M154.494 25.7305L125.149 19.4932C121.368 18.6894 117.651 21.1033 116.847 24.8848L108.115 65.967C107.311 69.7486 109.725 73.4657 113.506 74.2695L142.851 80.5068C146.632 81.3106 150.349 78.8967 151.153 75.1152L159.885 34.033C160.689 30.2514 158.275 26.5343 154.494 25.7305Z"
            fill={`url(#${uid}-p2)`}
            stroke="white"
            strokeOpacity="0.12"
          />
          <path
            d="M131.647 41.8322L140.847 51.4554L128.528 56.5045L131.647 41.8322Z"
            fill="white"
            fillOpacity="0.5"
          />
        </g>
        <path
          d="M108 12H76C71.5817 12 68 15.5817 68 20V66C68 70.4183 71.5817 74 76 74H108C112.418 74 116 70.4183 116 66V20C116 15.5817 112.418 12 108 12Z"
          fill={`url(#${uid}-p3)`}
          stroke={`url(#${uid}-p4)`}
          strokeOpacity="0.9"
        />
        <rect
          x="75"
          y="20"
          width="15"
          height="12"
          rx="2.5"
          fill={`url(#${uid}-p5)`}
        />
        <rect
          x="94"
          y="20"
          width="15"
          height="12"
          rx="2.5"
          fill="white"
          fillOpacity="0.14"
        />
        <rect
          x="75"
          y="36"
          width="15"
          height="12"
          rx="2.5"
          fill="white"
          fillOpacity="0.14"
        />
        <rect
          x="94"
          y="36"
          width="15"
          height="12"
          rx="2.5"
          fill="white"
          fillOpacity="0.14"
        />
        <rect
          x="75"
          y="54"
          width="34"
          height="2.5"
          rx="1.25"
          fill="white"
          fillOpacity="0.22"
        />
        <rect
          x="75"
          y="61"
          width="22"
          height="2.5"
          rx="1.25"
          fill="white"
          fillOpacity="0.22"
        />
        <path
          d="M122 4L123.6 8.4L128 10L123.6 11.6L122 16L120.4 11.6L116 10L120.4 8.4L122 4Z"
          fill="#FF8A3D"
        />
      </g>
      <defs>
        <radialGradient
          id={`${uid}-p0`}
          cx="0"
          cy="0"
          r="1"
          gradientUnits="userSpaceOnUse"
          gradientTransform="translate(92 70) scale(78 26)"
        >
          <stop stopColor="#FF6A2B" stopOpacity="0.32" />
          <stop offset="1" stopColor="#FF6A2B" stopOpacity="0" />
        </radialGradient>
        <linearGradient
          id={`${uid}-p1`}
          x1="22.6592"
          y1="27.1859"
          x2="34.3023"
          y2="81.9622"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#2A2624" />
          <stop offset="1" stopColor="#1A1817" />
        </linearGradient>
        <linearGradient
          id={`${uid}-p2`}
          x1="118.302"
          y1="18.0378"
          x2="106.659"
          y2="72.8141"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#2A2624" />
          <stop offset="1" stopColor="#1A1817" />
        </linearGradient>
        <linearGradient
          id={`${uid}-p3`}
          x1="68"
          y1="12"
          x2="68"
          y2="74"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#2A2624" />
          <stop offset="1" stopColor="#1A1817" />
        </linearGradient>
        <linearGradient
          id={`${uid}-p4`}
          x1="68"
          y1="12"
          x2="128.023"
          y2="58.4697"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#FFB36B" />
          <stop offset="0.55" stopColor="#FF6A2B" />
          <stop offset="1" stopColor="#D93A1A" />
        </linearGradient>
        <linearGradient
          id={`${uid}-p5`}
          x1="75"
          y1="20"
          x2="86.7073"
          y2="34.6341"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#FFB36B" />
          <stop offset="0.55" stopColor="#FF6A2B" />
          <stop offset="1" stopColor="#D93A1A" />
        </linearGradient>
        <clipPath id={`${uid}-clip`}>
          <rect width="184" height="92" fill="white" />
        </clipPath>
      </defs>
    </svg>
  )
}

export type ProjectPlaceholderStyle =
  "Ember" | "Dusk" | "Tide" | "Prism" | "Gold" | "Ash"

export interface ProjectPlaceholderProps {
  className?: string
  style?: ProjectPlaceholderStyle
}

export function ProjectPlaceholder({
  className,
  style = "Ember",
}: ProjectPlaceholderProps) {
  const uid = useId().replace(/:/g, "")

  return (
    <svg
      viewBox="0 0 211 300"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("h-75 w-52.75 overflow-hidden", className)}
      aria-hidden="true"
    >
      <rect width="211" height="300" fill={`url(#${uid}-bg)`} />

      {style === "Ember" && (
        <>
          <ellipse
            cx="55"
            cy="270"
            rx="105"
            ry="80"
            fill="#FF6A14"
            opacity="0.55"
            filter={`url(#${uid}-blur)`}
          />
          <ellipse
            cx="180"
            cy="280"
            rx="80"
            ry="60"
            fill="#FF6B7A"
            opacity="0.35"
            filter={`url(#${uid}-blur)`}
          />
          <rect opacity="0.3" y="214" width="211" height="1" fill="#FFA53A" />
          <circle opacity="0.95" cx="105" cy="191" r="21" fill="#FF6A14" />
        </>
      )}

      {style === "Dusk" && (
        <>
          <ellipse
            cx="35"
            cy="55"
            rx="105"
            ry="95"
            fill="#A995FF"
            opacity="0.3"
            filter={`url(#${uid}-blur)`}
          />
          <ellipse
            cx="175"
            cy="265"
            rx="95"
            ry="85"
            fill="#FF6A14"
            opacity="0.45"
            filter={`url(#${uid}-blur)`}
          />
          <circle opacity="0.35" cx="105" cy="139" r="64.5" stroke="#FFA53A" />
          <circle opacity="0.4" cx="105" cy="139" r="42.5" stroke="#A995FF" />
        </>
      )}

      {style === "Tide" && (
        <>
          <ellipse
            cx="100"
            cy="280"
            rx="140"
            ry="80"
            fill="#4FD6C4"
            opacity="0.35"
            filter={`url(#${uid}-blur)`}
          />
          {[4.5, 30.5, 56.5, 82.5, 108.5].map((r, idx) => (
            <circle
              key={r}
              opacity={0.4 - idx * 0.06}
              cx="105"
              cy="195"
              r={r}
              stroke="#4FD6C4"
            />
          ))}
        </>
      )}

      {style === "Prism" && (
        <>
          <ellipse
            cx="30"
            cy="150"
            rx="90"
            ry="100"
            fill="#62B5FF"
            opacity="0.3"
            filter={`url(#${uid}-blur)`}
          />
          <ellipse
            cx="175"
            cy="240"
            rx="85"
            ry="100"
            fill="#A995FF"
            opacity="0.35"
            filter={`url(#${uid}-blur)`}
          />
          <rect
            opacity="0.12"
            x="40"
            y="-40"
            width="26"
            height="420"
            transform="rotate(24 40 -40)"
            fill="#A995FF"
          />
          <rect
            opacity="0.18"
            x="110"
            y="-40"
            width="12"
            height="420"
            transform="rotate(24 110 -40)"
            fill="#62B5FF"
          />
          <rect
            opacity="0.45"
            x="150"
            y="-40"
            width="3"
            height="420"
            transform="rotate(24 150 -40)"
            fill="#FFA53A"
          />
        </>
      )}

      {style === "Gold" && (
        <>
          <ellipse
            cx="150"
            cy="35"
            rx="100"
            ry="85"
            fill="#FFD84D"
            opacity="0.28"
            filter={`url(#${uid}-blur)`}
          />
          <ellipse
            cx="35"
            cy="260"
            rx="105"
            ry="90"
            fill="#FF6A14"
            opacity="0.4"
            filter={`url(#${uid}-blur)`}
          />
          {[60, 94, 128, 162, 196, 230, 264].map((y, idx) => (
            <rect
              key={y}
              opacity={0.06 + idx * 0.025}
              y={y}
              width="211"
              height="1"
              fill="#FFD84D"
            />
          ))}
          <circle opacity="0.9" cx="153" cy="75" r="31" fill="#FFD84D" />
        </>
      )}

      {style === "Ash" && (
        <>
          <circle
            cx="110"
            cy="230"
            r="70"
            fill="#C92A08"
            opacity="0.32"
            filter={`url(#${uid}-blur)`}
          />
          {[35, 70, 106, 141, 176].map((x) => (
            <rect
              key={x}
              opacity="0.07"
              x={x}
              width="1"
              height="300"
              fill="#FFA53A"
            />
          ))}
          {[38, 75, 113, 150, 188, 225, 263].map((y) => (
            <rect
              key={y}
              opacity="0.07"
              y={y}
              width="211"
              height="1"
              fill="#FFA53A"
            />
          ))}
          <circle opacity="0.45" cx="106" cy="150" r="29.5" stroke="#FFA53A" />
          <circle cx="106" cy="150" r="4" fill="#FFA53A" />
        </>
      )}

      <defs>
        <filter
          id={`${uid}-blur`}
          x="-120"
          y="-120"
          width="450"
          height="540"
          filterUnits="userSpaceOnUse"
        >
          <feGaussianBlur stdDeviation="28" />
        </filter>
        <linearGradient
          id={`${uid}-bg`}
          x1="105.5"
          y1="0"
          x2="105.5"
          y2="300"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#050404" />
          <stop
            offset="1"
            stopColor={
              style === "Dusk"
                ? "#211B3B"
                : style === "Tide"
                  ? "#0E2B28"
                  : style === "Prism"
                    ? "#0F2436"
                    : style === "Ash"
                      ? "#121010"
                      : "#33100A"
            }
          />
        </linearGradient>
      </defs>
    </svg>
  )
}
