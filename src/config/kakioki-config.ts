import type { EncodingCandidate } from "@/types/types-media";
import type { SocialLink } from "@/types/types-chat";

export const KAKIOKI_CONFIG = {
  imageProcessing: {
    maxFileSize: 10 * 1024 * 1024,
    minAcceptedBytes: 64,
    maxDimension: 10000,
    maxWidth: 1920,
    maxHeight: 1080,
    quality: 80,
    defaultFormat: "webp" as const,
    defaultFit: "inside" as const,
    thumbnailSize: 150,
    allowedTypes: [
      "image/jpeg",
      "image/jpg",
      "image/png",
      "image/webp",
      "image/gif"
    ],
    allowedExtensions: [".jpg", ".jpeg", ".png", ".webp", ".gif"],
    mimeToExtension: {
      "image/jpeg": "jpg",
      "image/jpg": "jpg",
      "image/png": "png",
      "image/webp": "webp",
      "image/gif": "gif"
    } as Record<string, string>,
    formatToMime: {
      jpeg: "image/jpeg",
      jpg: "image/jpeg",
      png: "image/png",
      webp: "image/webp"
    } as Record<string, string>
  },

  videoProcessing: {
    maxFileSize: 50 * 256 * 1024,
    maxDuration: 60,
    allowedTypes: ["video/mp4", "video/webm", "video/quicktime"],
    allowedExtensions: [".mp4", ".webm", ".mov"]
  },

  fileUpload: {
    maxFileSize: 25 * 1024 * 1024,
    allowedTypes: [
      "image/jpeg",
      "image/jpg",
      "image/png",
      "image/webp",
      "image/gif",
      "video/mp4",
      "video/webm",
      "video/quicktime"
    ]
  },

  emoji: {
    categories: [
      "people",
      "nature",
      "foods",
      "activity",
      "places",
      "objects",
      "symbols",
      "flags"
    ],
    perLine: 8,
    maxFrequentRows: 2,
    searchPosition: "sticky" as const,
    navPosition: "bottom" as const
  },

  encryption: {
    keyLength: 32,
    nonceLength: 24
  },

  messages: {
    maxLength: 2000,
    inputMinHeight: 40,
    inputMaxHeight: 176,
    acceptedInputTypes: [
      "image/",
      "video/",
      "application/pdf",
      "text/plain",
      "application/msword",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "audio/mpeg",
      "audio/mp3",
      "audio/wav",
      "audio/ogg",
      "text/"
    ] as readonly string[],
    typingTimeout: 3000,
    loadHistoryCount: 50,
    maxHistoryLoad: 500,
    chatStates: ["sending", "sent", "delivered", "read", "error"] as const,
    deliveryToState: {
      sending: "sending",
      delivered: "delivered",
      read: "read",
      failed: "error",
      default: "sent"
    } as const
  },

  friends: {
    maxFriends: 100,
    requestTimeout: 7 * 24 * 60 * 60 * 1000,
    searchDebounceMs: 250
  },

  account: {
    autoDeleteDays: 2,
    millisecondsPerDay: 24 * 60 * 60 * 1000,
    deletionBatchSize: 100,
    maxUsernameLength: 10,
    minPasswordLength: 8,
    maxBioLength: 500,
    defaultBio: "Using Kakioki, enjoying my time on Earth.",
    userIdLength: 8,
    userIdChars: "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789",
    normalizedEmailLength: 255,
    saltLength: 16,
    secretKeyCiphertextLength: 48,
    maxLegacyPasswordLength: 255,
    userIdCreateAttempts: 5
  },

  ui: {
    storageKey: process.env.NEXT_PUBLIC_THEME_STORAGE_KEY ?? "kakioki-theme",
    themes: ["light", "dark", "auto"] as const,
    defaultTheme: "auto" as const,
    animationDuration: 200,
    toastDuration: 5000,
    alertCleanupDurationMs: 280,
    chatAnimationDurationMs: 360,
    errorDismissDelayMs: 4000,
    inputBounceDurationMs: 420,
    mediaLimitAnimationDurationMs: 360,
    mediaLimitVisibleDurationMs: 2640,
    statusUpdateTimeoutMs: 2500
  },

  presence: {
    staleTtlMs: 120_000,
    clockSkewToleranceMs: 5_000,
    idleTimeoutMs: 90_000,
    debounceMs: 300,
    minStateDurationMs: 10_000,
    lastSeenIntervalMs: 5 * 60 * 1000,
    activityEvents: ["mousemove", "keydown", "click", "touchstart"] as const
  },

  transport: {
    maxAblyPayloadBytes: 63_000,
    linkPreviewTimeoutMs: 6000,
    realtimeReauthTimeoutMs: 10_000,
    realtimeRetryDelayMs: 2000
  },

  sentry: {
    tracesSampleRate: process.env.NODE_ENV === "production" ? 0.1 : 1.0
  },

  rememberedKeyStore: {
    databaseName: "kakioki-e2ee",
    databaseVersion: 1,
    storeName: "remembered-key",
    recordKey: "device-key",
    ivBytes: 12
  },

  testing: {
    timeouts: {
      test: {
        default: 30_000,
        extended: 120_000,
        long: 180_000,
        authMigration: 60_000
      },
      assertion: {
        default: 10_000,
        extended: 30_000,
        unlockGate: 10_000
      },
      serverStartup: {
        development: 120_000,
        production: 180_000
      },
      globalSetupRequest: 30_000
    }
  },

  auth: {
    cookieName: "kakiokiToken",
    cookieMaxAgeSeconds: 60 * 60 * 24 * 7,
    jwtSecretMinLength: 32
  },

  socialLinks: [
    {
      label: "Twitter",
      href: "https://x.com/neuwair",
      ariaLabel: "Twitter, opens in a new tab"
    },
    {
      label: "Pixiv",
      href: "https://www.pixiv.net/en/users/102019144",
      ariaLabel: "Pixiv, opens in a new tab"
    },
    {
      label: "YouTube",
      href: "https://www.youtube.com/@Neuwair",
      ariaLabel: "YouTube, opens in a new tab"
    },
    {
      label: "GitHub",
      href: "https://github.com/Neuwair",
      ariaLabel: "GitHub, opens in a new tab"
    }
  ] as const satisfies SocialLink[],

  upload: {
    maxBytes: 4 * 1024 * 1024,
    documentMimeTypes: [
      "application/pdf",
      "text/plain",
      "application/msword",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "audio/mpeg",
      "audio/mp3",
      "audio/wav",
      "audio/ogg"
    ] as readonly string[]
  },

  mediaPreview: {
    maxWidth: 1280,
    maxHeight: 1280,
    quality: 0.8,
    skippedCountIncrement: 1,
    maxAttachments: 4
  },

  mediaRouteProcessing: {
    maxWidth: 1280,
    maxHeight: 1280,
    quality: 80
  },

  imageResize: {
    default: {
      maxWidth: 1280,
      maxHeight: 1280,
      quality: 0.8
    },
    fallback: {
      maxWidth: 800,
      maxHeight: 800,
      quality: 0.7
    },
    profile: {
      maxWidth: 400,
      maxHeight: 400,
      quality: 0.9
    }
  },

  fileSizeFormatting: {
    base: 1024,
    units: ["Bytes", "KB", "MB", "GB"] as const
  },

  linkify: {
    debounceMs: 800,
    youtubeIdPattern: /^[a-zA-Z0-9_-]{11}$/,
    previewEndpoint: "/api/link-preview",
    textWithLinksMaxUrlLength: 25
  },

  network: {
    blockedIpv4Cidrs: [
      "0.0.0.0/8",
      "10.0.0.0/8",
      "100.64.0.0/10",
      "127.0.0.0/8",
      "169.254.0.0/16",
      "172.16.0.0/12",
      "192.0.0.0/24",
      "192.0.2.0/24",
      "192.168.0.0/16",
      "198.18.0.0/15",
      "198.51.100.0/24",
      "203.0.113.0/24",
      "224.0.0.0/4",
      "240.0.0.0/4"
    ],
    blockedIpv6Cidrs: [
      "::/128",
      "::/96",
      "::1/128",
      "64:ff9b::/96",
      "2001::/32",
      "2001:db8::/32",
      "2002::/16",
      "fc00::/7",
      "fec0::/10",
      "fe80::/10",
      "ff00::/8"
    ]
  },

  csp: {
    reportOnly: false,
    ably: {
      ioWildcard: "*.ably.io",
      netWildcard: "*.ably.net",
      realtimeWildcard: "*.ably-realtime.com"
    },
    inlineSafeMimeTypes: [
      "image/jpeg",
      "image/jpg",
      "image/png",
      "image/webp",
      "image/gif",
      "video/mp4",
      "video/webm",
      "video/quicktime",
      "audio/mpeg",
      "audio/mp3",
      "audio/wav",
      "audio/ogg"
    ] as const
  },

  videoCompression: {
    maxFileSizeMB: 4,
    maxBytes: 4 * 1024 * 1024,
    sizeMarginBytes: 96 * 1024,
    maxAttempts: 5,
    targetBitrateHz: 900_000,
    minBitrateHz: 180_000,
    audioBitrateHz: 56_000,
    fps: 24,
    maxDimension: 1280,
    minDimension: 200,
    audioSampleRate: 48_000,
    minBytes: 256 * 1024
  },

  emailValidation: {
    genericError: "Something went wrong, please try again",
    safeErrors: [
      "This @email address is the same as the current one.",
      "This @email address is invalid."
    ]
  },

  encoding: {
    candidateCache: new Map<string, EncodingCandidate[]>(),
    webmVideoPreference: ["vp9", "vp8", "av1"],
    webmAudioPreference: ["opus", "vorbis"],
    mp4VideoPreference: ["avc", "vp9", "av1"],
    mp4AudioPreference: ["aac", "opus"]
  },

  sharpResize: {
    workerCode: `self.addEventListener('message', async function(e) {const {id,fileBuffer,type,maxWidth,maxHeight,quality}=e.data;try{const blob=new Blob([fileBuffer],{type});const imageBitmap=await createImageBitmap(blob);const srcW=imageBitmap.width;const srcH=imageBitmap.height;if(srcW<=maxWidth&&srcH<=maxHeight){const arr=await blob.arrayBuffer();self.postMessage({id,success:true,buffer:arr,mime:type});imageBitmap.close();return}const ratio=Math.min(maxWidth/srcW,maxHeight/srcH);const targetW=Math.max(1,Math.round(srcW*ratio));const targetH=Math.max(1,Math.round(srcH*ratio));if(typeof OffscreenCanvas!=='undefined'){const canvas=new OffscreenCanvas(targetW,targetH);const ctx=canvas.getContext('2d');ctx.drawImage(imageBitmap,0,0,targetW,targetH);imageBitmap.close();const blobOut=await canvas.convertToBlob({type:'image/webp',quality});const arrBuf=await blobOut.arrayBuffer();self.postMessage({id,success:true,buffer:arrBuf,mime:blobOut.type},[arrBuf]);return}else{const arr=await blob.arrayBuffer();imageBitmap.close();self.postMessage({id,success:true,buffer:arr,mime:type});return}}catch(err){self.postMessage({id,success:false,error:String(err)})}});`
  },

  videoTranscode: {
    mimeTypeForContainer: (container: "webm" | "mp4"): string =>
      container === "webm" ? "video/webm" : "video/mp4"
  }
} as const;

export type UploadMediaType = "image" | "video" | "file";

const MEDIA_UPLOAD_MAX_BYTES = {
  image: KAKIOKI_CONFIG.imageProcessing.maxFileSize,
  video: KAKIOKI_CONFIG.videoProcessing.maxFileSize,
  file: KAKIOKI_CONFIG.fileUpload.maxFileSize
} as const;

function formatUploadLimit(bytes: number): string {
  const megabyte = 1024 * 1024;
  const kilobyte = 1024;

  if (bytes % megabyte === 0) {
    return `${bytes / megabyte}MB`;
  }

  if (bytes < megabyte && bytes % kilobyte === 0) {
    return `${bytes / kilobyte}KB`;
  }

  return `${Math.round((bytes / megabyte) * 10) / 10}MB`;
}

export function getMediaUploadMaxBytes(mediaType: UploadMediaType): number {
  return MEDIA_UPLOAD_MAX_BYTES[mediaType];
}

export function getMediaUploadLimitLabel(mediaType: UploadMediaType): string {
  return formatUploadLimit(getMediaUploadMaxBytes(mediaType));
}
