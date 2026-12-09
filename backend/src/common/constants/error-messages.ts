export const ERROR_MESSAGES = {
    DB: {
        UNEXPECTED: 'An unexpected database error occurred.',

        NOT_FOUND: (entity = 'Record') =>
            `${entity} not found in the database.`,

        FOREIGN_KEY_FAILED:
            'Operation failed because a referenced record does not exist.',
    },

    SLOT: {
        NOT_FOUND: 'The requested scheduling slot does not exist.',

        NOT_AVAILABLE:
            'This scheduling slot is no longer available for booking.',

        ALREADY_CANCELED:
            'This scheduling slot has already been canceled and cannot be modified.',

        INVALID_START_TIME:
            'Invalid start time: the scheduling slot must start at least 30 minutes in the future.',

        INVALID_DURATION:
            'Invalid slot duration: the scheduling slot must be at least 1 hour long.',

        TIME_CONFLICT:
            'The selected time range overlaps with an existing scheduling slot for this counselor.',
    },

    APPOINTMENT: {
        NOT_FOUND:
            'The requested appointment does not exist or was already deleted.',

        ALREADY_CANCELED: 'This appointment has already been canceled.',
    },

    DOCUMENT: {
        NOT_FOUND: 'The requested document does not exist.',

        NOT_UPLOADED: 'The document has not been uploaded to storage yet.',

        NAME_REQUIRED:
            'Document name is required for therapy workspace documents.',

        APPOINTMENT_NOT_ALLOWED:
            'Only therapy workspace documents can be linked to an appointment.',

        APPOINTMENT_REQUIRED:
            'Appointment ID is required for therapy workspace documents.',

        DELETE_NOT_ALLOWED: 'Only therapy workspace documents can be deleted.',

        INVALID_FILE_SIZE:
            'Invalid file size: the document must be greater than 0 bytes and below 50 MB.',

        INVALID_FILE_TYPE:
            'Invalid file type: only PDF, JPEG, and PNG documents are allowed.',
    },

    S3: {
        UNEXPECTED: 'An unexpected storage error occurred.',
    },
} as const;
