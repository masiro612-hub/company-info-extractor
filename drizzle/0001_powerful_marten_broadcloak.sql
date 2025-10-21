CREATE TABLE `companies` (
	`id` varchar(64) NOT NULL,
	`url` text NOT NULL,
	`companyName` text,
	`representative` text,
	`media` text,
	`genre` text,
	`address` text,
	`phone` text,
	`mobile` text,
	`instagram` text,
	`doctorsFile` text,
	`contactedRepresentative` text,
	`keyPoints` text,
	`userId` varchar(64) NOT NULL,
	`createdAt` timestamp DEFAULT (now()),
	`updatedAt` timestamp DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `companies_id` PRIMARY KEY(`id`)
);
