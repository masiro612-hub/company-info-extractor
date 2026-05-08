-- Google OAuth accounts
CREATE TABLE IF NOT EXISTS `google_accounts` (
  `id` varchar(64) NOT NULL,
  `userId` varchar(64) NOT NULL,
  `accountName` text,
  `email` text,
  `accessToken` text NOT NULL,
  `refreshToken` text,
  `expiresAt` timestamp,
  `createdAt` timestamp DEFAULT (now()),
  `updatedAt` timestamp DEFAULT (now()),
  CONSTRAINT `google_accounts_id` PRIMARY KEY(`id`)
);

-- Instagram OAuth accounts
CREATE TABLE IF NOT EXISTS `instagram_accounts` (
  `id` varchar(64) NOT NULL,
  `userId` varchar(64) NOT NULL,
  `instagramUserId` varchar(128) NOT NULL,
  `username` text,
  `accessToken` text NOT NULL,
  `expiresAt` timestamp,
  `createdAt` timestamp DEFAULT (now()),
  `updatedAt` timestamp DEFAULT (now()),
  CONSTRAINT `instagram_accounts_id` PRIMARY KEY(`id`)
);

-- GBP Locations (stores)
CREATE TABLE IF NOT EXISTS `gbp_locations` (
  `id` varchar(64) NOT NULL,
  `userId` varchar(64) NOT NULL,
  `googleAccountId` varchar(64),
  `locationName` text NOT NULL,
  `gbpLocationId` text,
  `gbpAccountId` text,
  `address` text,
  `phone` text,
  `website` text,
  `primaryCategory` text,
  `description` text,
  `regularHours` text,
  `specialHours` text,
  `lat` double,
  `lng` double,
  `photoUrl` text,
  `isActive` boolean DEFAULT true,
  `createdAt` timestamp DEFAULT (now()),
  `updatedAt` timestamp DEFAULT (now()),
  CONSTRAINT `gbp_locations_id` PRIMARY KEY(`id`)
);

-- GBP Posts
CREATE TABLE IF NOT EXISTS `gbp_posts` (
  `id` varchar(64) NOT NULL,
  `locationId` varchar(64) NOT NULL,
  `gbpPostId` text,
  `postType` enum('STANDARD','EVENT','OFFER','ALERT') DEFAULT 'STANDARD',
  `summary` text,
  `mediaUrl` text,
  `mediaType` enum('PHOTO','VIDEO') DEFAULT 'PHOTO',
  `callToActionType` text,
  `callToActionUrl` text,
  `eventTitle` text,
  `eventStartDate` text,
  `eventEndDate` text,
  `offerTitle` text,
  `offerCouponCode` text,
  `instagramMediaId` text,
  `status` enum('draft','published','failed') DEFAULT 'draft',
  `publishedAt` timestamp,
  `createdAt` timestamp DEFAULT (now()),
  `updatedAt` timestamp DEFAULT (now()),
  CONSTRAINT `gbp_posts_id` PRIMARY KEY(`id`)
);

-- GBP Reviews (cached)
CREATE TABLE IF NOT EXISTS `gbp_reviews` (
  `id` varchar(64) NOT NULL,
  `locationId` varchar(64) NOT NULL,
  `gbpReviewId` text,
  `reviewerName` text,
  `reviewerPhotoUrl` text,
  `starRating` enum('ONE','TWO','THREE','FOUR','FIVE'),
  `comment` text,
  `replyText` text,
  `replyUpdatedAt` timestamp,
  `createTime` timestamp,
  `updateTime` timestamp,
  `syncedAt` timestamp DEFAULT (now()),
  CONSTRAINT `gbp_reviews_id` PRIMARY KEY(`id`)
);

-- Instagram sync settings per location
CREATE TABLE IF NOT EXISTS `instagram_sync_settings` (
  `id` varchar(64) NOT NULL,
  `locationId` varchar(64) NOT NULL,
  `instagramAccountId` varchar(64),
  `autoSync` boolean DEFAULT false,
  `postType` enum('STANDARD','EVENT','OFFER') DEFAULT 'STANDARD',
  `addHashtags` boolean DEFAULT true,
  `lastSyncedAt` timestamp,
  `createdAt` timestamp DEFAULT (now()),
  `updatedAt` timestamp DEFAULT (now()),
  CONSTRAINT `instagram_sync_settings_id` PRIMARY KEY(`id`)
);

-- Instagram synced posts tracking
CREATE TABLE IF NOT EXISTS `instagram_synced_posts` (
  `id` varchar(64) NOT NULL,
  `locationId` varchar(64) NOT NULL,
  `instagramMediaId` varchar(128) NOT NULL,
  `gbpPostId` varchar(64),
  `syncedAt` timestamp DEFAULT (now()),
  CONSTRAINT `instagram_synced_posts_id` PRIMARY KEY(`id`)
);
