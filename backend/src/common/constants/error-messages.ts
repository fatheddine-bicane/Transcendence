import {
    SUPPORTED_LANGUAGES,
    type SupportedLanguage,
} from '../../auth/dto/auth.dto.js';

export type LocalizedMessage = Record<SupportedLanguage, string>;

export function isLocalizedMessage(value: unknown): value is LocalizedMessage {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
        return false;
    }

    return SUPPORTED_LANGUAGES.every(
        (lang) => typeof (value as Record<string, unknown>)[lang] === 'string',
    );
}

export const ERROR_MESSAGES = {
    DB: {
        UNEXPECTED: {
            ar: 'حدث خطأ غير متوقع في قاعدة البيانات.',
            en: 'An unexpected database error occurred.',
            es: 'Ocurrió un error inesperado en la base de datos.',
            fr: 'Une erreur inattendue de base de données est survenue.',
        } satisfies LocalizedMessage,

        NOT_FOUND: (entity?: string): LocalizedMessage => ({
            ar: entity
                ? `لم يتم العثور على ${entity} في قاعدة البيانات.`
                : 'لم يتم العثور على السجل في قاعدة البيانات.',
            en: `${entity ?? 'Record'} not found in the database.`,
            es: entity
                ? `${entity} no se encontró en la base de datos.`
                : 'No se encontró el registro en la base de datos.',
            fr: entity
                ? `${entity} introuvable dans la base de données.`
                : 'Enregistrement introuvable dans la base de données.',
        }),

        FOREIGN_KEY_FAILED: {
            ar: 'فشلت العملية لأن السجل المرجعي غير موجود.',
            en: 'Operation failed because a referenced record does not exist.',
            es: 'La operación falló porque un registro referenciado no existe.',
            fr: "L'opération a échoué car un enregistrement référencé n'existe pas.",
        } satisfies LocalizedMessage,
    },

    SLOT: {
        NOT_FOUND: {
            ar: 'فترة الموعد المطلوبة غير موجودة.',
            en: 'The requested scheduling slot does not exist.',
            es: 'El horario solicitado no existe.',
            fr: "Le créneau demandé n'existe pas.",
        } satisfies LocalizedMessage,

        NOT_AVAILABLE: {
            ar: 'لم تعد فترة الموعد هذه متاحة للحجز.',
            en: 'This scheduling slot is no longer available for booking.',
            es: 'Este horario ya no está disponible para reservar.',
            fr: "Ce créneau n'est plus disponible à la réservation.",
        } satisfies LocalizedMessage,

        ALREADY_CANCELED: {
            ar: 'تم إلغاء فترة الموعد هذه بالفعل ولا يمكن تعديلها.',
            en: 'This scheduling slot has already been canceled and cannot be modified.',
            es: 'Este horario ya ha sido cancelado y no se puede modificar.',
            fr: 'Ce créneau a déjà été annulé et ne peut pas être modifié.',
        } satisfies LocalizedMessage,

        INVALID_START_TIME: {
            ar: 'وقت البدء غير صالح: يجب أن تبدأ فترة الموعد بعد 30 دقيقة على الأقل من الآن.',
            en: 'Invalid start time: the scheduling slot must start at least 30 minutes in the future.',
            es: 'Hora de inicio no válida: el horario debe comenzar al menos 30 minutos en el futuro.',
            fr: 'Heure de début invalide : le créneau doit commencer dans au moins 30 minutes.',
        } satisfies LocalizedMessage,

        INVALID_DURATION: {
            ar: 'مدة الفترة غير صالحة: يجب أن تكون مدة فترة الموعد ساعة واحدة على الأقل.',
            en: 'Invalid slot duration: the scheduling slot must be at least 1 hour long.',
            es: 'Duración de horario no válida: el horario debe durar al menos 1 hora.',
            fr: 'Durée du créneau invalide : le créneau doit durer au moins 1 heure.',
        } satisfies LocalizedMessage,

        TIME_CONFLICT: {
            ar: 'يتعارض النطاق الزمني المحدد مع فترة موعد حالية لهذا المستشار.',
            en: 'The selected time range overlaps with an existing scheduling slot for this counselor.',
            es: 'El rango de tiempo seleccionado se superpone con un horario existente para este consejero.',
            fr: 'La plage horaire sélectionnée chevauche un créneau existant pour ce conseiller.',
        } satisfies LocalizedMessage,
    },

    APPOINTMENT: {
        NOT_FOUND: {
            ar: 'الموعد المطلوب غير موجود أو تم حذفه بالفعل.',
            en: 'The requested appointment does not exist or was already deleted.',
            es: 'La cita solicitada no existe o ya fue eliminada.',
            fr: "Le rendez-vous demandé n'existe pas ou a déjà été supprimé.",
        } satisfies LocalizedMessage,

        ALREADY_CANCELED: {
            ar: 'تم إلغاء هذا الموعد بالفعل.',
            en: 'This appointment has already been canceled.',
            es: 'Esta cita ya ha sido cancelada.',
            fr: 'Ce rendez-vous a déjà été annulé.',
        } satisfies LocalizedMessage,
    },

    SERVER: {
        INTERNAL_ERROR: {
            ar: 'حدث خطأ داخلي في الخادم.',
            en: 'Internal server error',
            es: 'Error interno del servidor.',
            fr: 'Erreur interne du serveur.',
        } satisfies LocalizedMessage,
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
    CHAT: {
        NOT_PARTICIPANT: {
            ar: 'أنت لست طرفاً في جلسة الموعد هذه.',
            en: 'You are not a participant in this appointment session.',
            es: 'No eres participante de esta sesión de cita.',
            fr: "Vous n'êtes pas participant à cette session de rendez-vous.",
        } satisfies LocalizedMessage,

        SESSION_NOT_LIVE: {
            ar: 'المحادثة متاحة فقط عندما تكون الجلسة مباشرة وفي وقتها المحدد.',
            en: 'Chat is only available while the session is live and within its scheduled time.',
            es: 'El chat solo está disponible mientras la sesión esté en vivo y dentro de su horario.',
            fr: "Le chat n'est disponible que lorsque la session est en direct et pendant le créneau prévu.",
        } satisfies LocalizedMessage,

        EMPTY_MESSAGE: {
            ar: 'لا يمكن إرسال رسالة فارغة.',
            en: 'Message content cannot be empty.',
            es: 'El contenido del mensaje no puede estar vacío.',
            fr: 'Le contenu du message ne peut pas être vide.',
        } satisfies LocalizedMessage,

        INVALID_APPOINTMENT_ID: {
            ar: 'معرّف الموعد غير صالح.',
            en: 'Invalid appointment ID.',
            es: 'ID de cita no válido.',
            fr: 'Identifiant de rendez-vous invalide.',
        } satisfies LocalizedMessage,

        UNAUTHORIZED: {
            ar: 'غير مصرح لك بالوصول.',
            en: 'Unauthorized.',
            es: 'No autorizado.',
            fr: 'Non autorisé.',
        } satisfies LocalizedMessage,
    },
} as const;
