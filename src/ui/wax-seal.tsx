import { useId } from 'react'

/** Wax seal: a deep red puddle lit for depth, a pressed well with a raised lip, a beaded ring with a small sparkle, and a milky-pink raised script "m" (Great Vibes, outlined so no font loads). Gradient and filter ids carry a per-instance prefix so several seals can share a page. Decoration, so aria-hidden. */
export function WaxSeal({ className = '' }: { className?: string }) {
  const id = useId().replace(/:/g, '')
  return (
    <svg viewBox="0 0 240 240" aria-hidden="true" className={className}>
      <defs>
        <radialGradient id={`${id}wax`} cx=".42" cy=".36" r=".72">
          <stop offset="0" stopColor="#93303a" />
          <stop offset=".55" stopColor="#6b1a1e" />
          <stop offset="1" stopColor="#4a1013" />
        </radialGradient>
        <radialGradient id={`${id}well`} cx=".5" cy=".58" r=".6">
          <stop offset="0" stopColor="#701d22" />
          <stop offset="1" stopColor="#561317" />
        </radialGradient>
        <linearGradient id={`${id}rimIn`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#26060a" stopOpacity=".85" />
          <stop offset=".5" stopColor="#5a1418" stopOpacity="0" />
          <stop offset="1" stopColor="#eaa6ac" stopOpacity=".7" />
        </linearGradient>
        <linearGradient id={`${id}rimOut`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f3b9be" stopOpacity=".8" />
          <stop offset=".5" stopColor="#8f2d33" stopOpacity="0" />
          <stop offset="1" stopColor="#26060a" stopOpacity=".55" />
        </linearGradient>
        <filter id={`${id}puddle`} x="-15%" y="-15%" width="130%" height="135%">
          <feGaussianBlur in="SourceAlpha" stdDeviation="4" result="b" />
          <feSpecularLighting in="b" surfaceScale="5" specularConstant=".75" specularExponent="22" lightingColor="#ffd9dc" result="s">
            <feDistantLight azimuth="225" elevation="40" />
          </feSpecularLighting>
          <feComposite in="s" in2="SourceAlpha" operator="in" result="sIn" />
          <feComposite in="SourceGraphic" in2="sIn" operator="arithmetic" k2="1" k3=".55" result="lit" />
          <feGaussianBlur in="SourceAlpha" stdDeviation="3.5" result="sh" />
          <feOffset in="sh" dx="1.5" dy="4" result="sho" />
          <feFlood floodColor="#3b2a26" floodOpacity=".38" />
          <feComposite in2="sho" operator="in" result="shadow" />
          <feMerge>
            <feMergeNode in="shadow" />
            <feMergeNode in="lit" />
          </feMerge>
        </filter>
        <filter id={`${id}m`} x="-15%" y="-15%" width="130%" height="130%">
          <feOffset in="SourceAlpha" dx="1.4" dy="2.2" result="o" />
          <feGaussianBlur in="o" stdDeviation="1.6" result="ob" />
          <feFlood floodColor="#240507" floodOpacity=".75" />
          <feComposite in2="ob" operator="in" result="sh" />
          <feGaussianBlur in="SourceAlpha" stdDeviation="1.2" result="b" />
          <feSpecularLighting in="b" surfaceScale="2" specularConstant=".55" specularExponent="18" lightingColor="#ffffff" result="sp">
            <feDistantLight azimuth="225" elevation="40" />
          </feSpecularLighting>
          <feComposite in="sp" in2="SourceAlpha" operator="in" result="spIn" />
          <feComposite in="SourceGraphic" in2="spIn" operator="arithmetic" k2="1" k3=".5" result="lit" />
          <feMerge>
            <feMergeNode in="sh" />
            <feMergeNode in="lit" />
          </feMerge>
        </filter>
      </defs>
      <path d="M218.4 120C218.2 123.2 217.5 126.4 216.8 129.5C216.1 132.7 214.9 135.7 214 138.7C213.1 141.7 212.2 144.7 211.5 147.7C210.7 150.8 210.1 153.9 209.3 157C208.4 160.1 207.5 163.2 206.3 166.1C205.1 169.1 203.7 172.1 201.9 174.7C200.1 177.4 198 179.9 195.6 182C193.2 184.2 190.2 185.8 187.6 187.6C184.9 189.3 182.1 190.8 179.6 192.6C177.1 194.4 174.8 196.5 172.3 198.2C169.7 200 167.1 201.7 164.4 203.1C161.7 204.5 158.8 205.6 155.9 206.7C153 207.7 150.1 208.7 147.1 209.5C144.2 210.2 141.2 211 138.2 211.3C135.1 211.7 132 211.7 129 211.3C126 211 122.9 210 120 209.4C117.1 208.7 114.3 207.8 111.4 207.4C108.5 207.1 105.7 207.2 102.6 207.4C99.6 207.6 96.4 208.4 93.1 208.6C89.9 208.8 86.5 209.1 83.3 208.7C80.1 208.2 77 207.2 74 206C71.1 204.8 68.4 203 65.6 201.4C62.9 199.7 60.2 197.9 57.6 196C55 194.2 52.3 192.3 49.9 190.1C47.5 187.9 45.3 185.5 43.4 182.8C41.6 180.2 40.1 177.2 38.7 174.3C37.4 171.4 36.3 168.3 35.1 165.4C34 162.4 32.7 159.5 31.7 156.6C30.8 153.6 29.6 150.6 29.2 147.6C28.7 144.5 28.6 141.3 28.8 138.1C29.1 135 30.1 131.8 30.8 128.8C31.4 125.8 32.4 122.9 32.8 120C33.1 117.1 33.1 114.3 32.9 111.4C32.7 108.5 31.9 105.5 31.6 102.4C31.4 99.4 31.1 96.2 31.3 93.1C31.6 90 32.3 87 33.2 84C34 81.1 35.3 78.3 36.5 75.4C37.7 72.5 39 69.7 40.3 66.8C41.6 63.9 42.7 60.7 44.4 57.9C46 55.2 47.8 52.3 50.2 50.2C52.7 48.2 56 47 59 45.7C62 44.3 65.3 43.7 68 42.2C70.8 40.7 73.1 38.8 75.6 36.9C78.1 35 80.3 32.5 83 30.7C85.7 29 88.6 27.5 91.6 26.5C94.6 25.5 97.9 25.3 101.1 24.9C104.2 24.6 107.4 24.6 110.6 24.5C113.7 24.3 116.8 24 120 23.8C123.2 23.6 126.4 23.3 129.5 23.5C132.7 23.7 135.8 24.2 138.9 25C141.9 25.8 144.9 27.2 147.8 28.4C150.7 29.6 153.4 31.1 156.3 32.3C159.2 33.5 162.3 34.3 165 35.7C167.8 37.1 170.8 38.5 172.9 40.8C175.1 43.1 176.5 46.5 177.9 49.4C179.3 52.4 180 55.9 181.4 58.6C182.8 61.2 184.3 63.5 186.3 65.6C188.3 67.6 190.9 69.2 193.3 71C195.8 72.9 198.8 74.5 201.1 76.6C203.5 78.7 205.8 81.1 207.7 83.7C209.5 86.3 210.8 89.2 212.1 92.1C213.4 95 214.4 98 215.3 101C216.2 104.1 217.1 107.2 217.6 110.4C218.1 113.5 218.5 116.8 218.4 120Z" fill={`url(#${id}wax)`} filter={`url(#${id}puddle)`} />
      <circle cx="120" cy="120" r="70" fill={`url(#${id}well)`} />
      <circle cx="120" cy="120" r="70" fill="none" stroke={`url(#${id}rimIn)`} strokeWidth="3.2" />
      <circle cx="120" cy="120" r="73.6" fill="none" stroke={`url(#${id}rimOut)`} strokeWidth="2.4" />
      <g filter={`url(#${id}m)`} fill="#f6e2de" opacity=".88">
        <circle cx="140.2" cy="64.6" r="1.9" />
        <circle cx="149.5" cy="68.9" r="1.9" />
        <circle cx="157.9" cy="74.8" r="1.9" />
        <circle cx="165.2" cy="82.1" r="1.9" />
        <circle cx="171.1" cy="90.5" r="1.9" />
        <circle cx="175.4" cy="99.8" r="1.9" />
        <circle cx="178.1" cy="109.8" r="1.9" />
        <circle cx="179.0" cy="120.0" r="1.9" />
        <circle cx="178.1" cy="130.2" r="1.9" />
        <circle cx="175.4" cy="140.2" r="1.9" />
        <circle cx="171.1" cy="149.5" r="1.9" />
        <circle cx="165.2" cy="157.9" r="1.9" />
        <circle cx="157.9" cy="165.2" r="1.9" />
        <circle cx="149.5" cy="171.1" r="1.9" />
        <circle cx="140.2" cy="175.4" r="1.9" />
        <circle cx="130.2" cy="178.1" r="1.9" />
        <circle cx="120.0" cy="179.0" r="1.9" />
        <circle cx="109.8" cy="178.1" r="1.9" />
        <circle cx="99.8" cy="175.4" r="1.9" />
        <circle cx="90.5" cy="171.1" r="1.9" />
        <circle cx="82.1" cy="165.2" r="1.9" />
        <circle cx="74.8" cy="157.9" r="1.9" />
        <circle cx="68.9" cy="149.5" r="1.9" />
        <circle cx="64.6" cy="140.2" r="1.9" />
        <circle cx="61.9" cy="130.2" r="1.9" />
        <circle cx="61.0" cy="120.0" r="1.9" />
        <circle cx="61.9" cy="109.8" r="1.9" />
        <circle cx="64.6" cy="99.8" r="1.9" />
        <circle cx="68.9" cy="90.5" r="1.9" />
        <circle cx="74.8" cy="82.1" r="1.9" />
        <circle cx="82.1" cy="74.8" r="1.9" />
        <circle cx="90.5" cy="68.9" r="1.9" />
        <circle cx="99.8" cy="64.6" r="1.9" />
        <path transform="translate(120 61) scale(0.62)" d="M0-10C.9-2.6 2.6-.9 10 0 2.6.9.9 2.6 0 10-.9 2.6-2.6.9-10 0-2.6-.9-.9-2.6 0-10Z" />
      </g>
      <path transform="translate(82.6 143.0) scale(1.38)" d="M-3.8 0.5Q-0.1 -6.6 3.2 -13.8Q6.5 -20.9 9.9 -27.3Q11.9 -30.9 13.2 -32.4Q14.6 -33.8 16.9 -33.8Q17.7 -33.8 18.6 -33.6Q19.5 -33.3 20.4 -33.3Q21 -33.3 21.3 -33.4Q19.9 -32.6 17.7 -29.5Q15.5 -26.3 13.2 -22.2Q10.9 -18.1 9.1 -14.5Q11 -16.8 13.1 -19.1Q15.1 -21.4 17.6 -23.5Q19.8 -25.4 22.2 -27.7Q24.7 -29.9 27.1 -31.5Q29.5 -33.1 31.3 -33.1Q32 -33.1 32.2 -33Q34.1 -32.2 34.1 -30.4Q34.1 -29.8 33.6 -28.6Q32.3 -25.2 30.3 -21.7Q28.2 -18.1 26.4 -14.5Q27.9 -16.3 30.1 -18.9Q32.4 -21.5 34.7 -23.5Q36.9 -25.5 40.3 -27.7Q43.7 -29.9 47 -31.5Q50.3 -33.1 52.3 -33.1Q53 -33.1 53.3 -33Q53.3 -33 52.2 -31.1Q51.1 -29.1 49.5 -26Q47.8 -22.8 46.1 -19.2Q44.4 -15.7 43.1 -12.5Q41.7 -9.2 41.3 -7Q41 -5.7 41 -4.6Q41 -3 41.6 -2.5Q42.2 -2 42.9 -2Q44.9 -2 46.9 -3.7Q48.8 -5.4 50.7 -8.1Q52.6 -10.7 54.2 -13.7Q55.7 -16.7 56.8 -19.3Q58 -19.3 58 -18.4Q56.9 -15.7 55.2 -12.5Q53.6 -9.2 51.5 -6.3Q49.4 -3.4 46.9 -1.5Q44.4 0.4 41.5 0.4Q39.4 0.4 37.6 -1Q35.7 -2.4 35.7 -6.2Q35.7 -10.3 37.7 -14.4Q39.6 -18.5 41.7 -21.9Q42.7 -23.6 42.7 -24.6Q42.7 -25.8 41.5 -25.8Q40.5 -25.8 38.8 -24.8Q37 -23.8 34.4 -21.3Q32.8 -19.8 30.7 -17.1Q28.5 -14.5 26.3 -11.4Q24.1 -8.3 22.5 -5.3Q20.9 -2.3 20.4 0Q18.9 0 18 -1.2Q17.1 -2.5 17.1 -4.2Q17.1 -4.5 17.1 -4.8Q17.1 -5.1 17.2 -5.5Q17.7 -8.6 18.8 -10.8Q19.9 -12.9 21.3 -15.8Q22 -17.1 22.9 -18.9Q23.8 -20.6 24.5 -22.2Q25.2 -23.9 25.2 -25Q25.2 -26 24.4 -26Q23.5 -26 22.1 -25.1Q20.6 -24.2 19.3 -23.1Q18 -21.9 17.3 -21.3Q14.8 -18.9 11.2 -14.4Q7.7 -9.9 3.5 -1.6Q2.9 -0.5 2.1 -0.2Q1.3 0 -0.4 0Q-1.5 0 -2.2 0.1Q-3 0.1 -3.8 0.5Z" fill="#f6e2de" stroke="#f6e2de" strokeWidth="1.9" strokeLinejoin="round" filter={`url(#${id}m)`} />
    </svg>
  )
}
