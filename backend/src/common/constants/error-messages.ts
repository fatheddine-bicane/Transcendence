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

    AUTH: {
        // Used by AuthenticationGuard / AuthorizationGuard. Still bare Nest /
        // en-only elsewhere: auth.controller refresh (missing cookie),
        // AuthService signup (email in use) + signup InternalServerError.
        UNAUTHORIZED: {
            ar: 'المصادقة مطلوبة أو غير صالحة.',
            en: 'Authentication is required or invalid.',
            es: 'Se requiere autenticación o es inválida.',
            fr: "L'authentification est requise ou invalide.",
        } satisfies LocalizedMessage,

        INVALID_CURRENT_PASSWORD: {
            ar: 'تعذّر التحقق من كلمة المرور الحالية.',
            en: 'Could not verify your current password.',
            es: 'No se pudo verificar tu contraseña actual.',
            fr: 'Impossible de vérifier votre mot de passe actuel.',
        } satisfies LocalizedMessage,

        PASSWORD_CHANGE_CONFLICT: {
            ar: 'تغيّرت إعدادات الحساب أثناء الطلب. حاول مرة أخرى.',
            en: 'Your account changed during the request. Try again.',
            es: 'Tu cuenta cambió durante la solicitud. Inténtalo de nuevo.',
            fr: 'Votre compte a changé pendant la demande. Réessayez.',
        } satisfies LocalizedMessage,

        FORBIDDEN: {
            ar: 'الوصول إلى هذا المورد غير مسموح.',
            en: 'Access to this resource is forbidden.',
            es: 'El acceso a este recurso está prohibido.',
            fr: "L'accès à cette ressource est interdit.",
        } satisfies LocalizedMessage,

        COUNSELOR_GENDER_REQUIRED: {
            ar: 'الجنس مطلوب لتسجيل حساب الأخصائي.',
            en: 'Gender is required for counselor signup.',
            es: 'El género es obligatorio para el registro de especialistas.',
            fr: 'Le genre est requis pour l’inscription en tant que praticien.',
        } satisfies LocalizedMessage,
    },

    ROLE: {
        NOT_FOUND: {
            ar: 'الدور المطلوب غير موجود.',
            en: 'The requested role does not exist.',
            es: 'El rol solicitado no existe.',
            fr: "Le rôle demandé n'existe pas.",
        } satisfies LocalizedMessage,

        SYSTEM_IMMUTABLE: {
            ar: 'لا يمكن تعديل أدوار النظام أو حذفها عبر واجهة البرمجة.',
            en: 'System roles cannot be modified or deleted via the API.',
            es: 'Los roles del sistema no se pueden modificar ni eliminar a través de la API.',
            fr: "Les rôles système ne peuvent pas être modifiés ou supprimés via l'API.",
        } satisfies LocalizedMessage,

        IN_USE: {
            ar: 'لا يمكن حذف الدور لأنه معيّن لمستخدم واحد أو أكثر.',
            en: 'Cannot delete a role that is assigned to one or more users.',
            es: 'No se puede eliminar un rol asignado a uno o más usuarios.',
            fr: 'Impossible de supprimer un rôle assigné à un ou plusieurs utilisateurs.',
        } satisfies LocalizedMessage,

        NAME_TAKEN: {
            ar: 'اسم الدور مستخدم بالفعل.',
            en: 'A role with this name already exists.',
            es: 'Ya existe un rol con este nombre.',
            fr: 'Un rôle avec ce nom existe déjà.',
        } satisfies LocalizedMessage,

        PERMISSIONS_INVALID: {
            ar: 'واحد أو أكثر من الأذونات غير موجود.',
            en: 'One or more permissions were not found.',
            es: 'Uno o más permisos no se encontraron.',
            fr: 'Une ou plusieurs autorisations sont introuvables.',
        } satisfies LocalizedMessage,

        PERMISSIONS_ADMIN_ONLY: {
            ar: 'أذونات إدارة الأدوار (إنشاء/تحديث/حذف) مخصصة لدور المسؤول فقط.',
            en: 'Role management permissions (create/update/delete) are reserved for the admin role.',
            es: 'Los permisos de gestión de roles (crear/actualizar/eliminar) están reservados para el rol de administrador.',
            fr: 'Les autorisations de gestion des rôles (créer/mettre à jour/supprimer) sont réservées au rôle administrateur.',
        } satisfies LocalizedMessage,
    },

    USER: {
        NOT_FOUND: {
            ar: 'المستخدم المطلوب غير موجود.',
            en: 'The requested user does not exist.',
            es: 'El usuario solicitado no existe.',
            fr: "L'utilisateur demandé n'existe pas.",
        } satisfies LocalizedMessage,

        EMAIL_TAKEN: {
            ar: 'عنوان البريد الإلكتروني مستخدم بالفعل.',
            en: 'A user with this email already exists.',
            es: 'Ya existe un usuario con este correo electrónico.',
            fr: 'Un utilisateur avec cet e-mail existe déjà.',
        } satisfies LocalizedMessage,

        ROLE_NOT_ASSIGNABLE: {
            ar: 'لا يمكن تعيين هذا الدور لمستخدم داخلي.',
            en: 'This role cannot be assigned to an internal user.',
            es: 'Este rol no se puede asignar a un usuario interno.',
            fr: 'Ce rôle ne peut pas être attribué à un utilisateur interne.',
        } satisfies LocalizedMessage,

        SELF_DELETE: {
            ar: 'لا يمكنك حذف حسابك الخاص.',
            en: 'You cannot delete your own account.',
            es: 'No puedes eliminar tu propia cuenta.',
            fr: 'Vous ne pouvez pas supprimer votre propre compte.',
        } satisfies LocalizedMessage,

        SELF_ROLE_CHANGE: {
            ar: 'لا يمكنك تغيير دورك الخاص.',
            en: 'You cannot change your own role.',
            es: 'No puedes cambiar tu propio rol.',
            fr: 'Vous ne pouvez pas modifier votre propre rôle.',
        } satisfies LocalizedMessage,

        LAST_ADMIN: {
            ar: 'لا يمكن إزالة أو حذف آخر مسؤول.',
            en: 'Cannot remove or delete the last admin.',
            es: 'No se puede quitar o eliminar el último administrador.',
            fr: 'Impossible de retirer ou de supprimer le dernier administrateur.',
        } satisfies LocalizedMessage,

        INVITE_NOT_PENDING: {
            ar: 'لا يمكن إعادة إرسال الدعوة إلا للمستخدمين الذين لم يغيروا كلمة المرور بعد.',
            en: 'Invite can only be resent for users who still must change their password.',
            es: 'Solo se puede reenviar la invitación a usuarios que aún deben cambiar su contraseña.',
            fr: "L'invitation ne peut être renvoyée que pour les utilisateurs qui doivent encore changer leur mot de passe.",
        } satisfies LocalizedMessage,

        NOT_INTERNAL: {
            ar: 'لا يمكن إعادة إرسال الدعوة إلا للمستخدمين الداخليين.',
            en: 'Invite can only be resent for internal users.',
            es: 'Solo se puede reenviar la invitación a usuarios internos.',
            fr: "L'invitation ne peut être renvoyée que pour les utilisateurs internes.",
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

        DELETE_NOT_ALLOWED:
            'Only profile pictures and therapy workspace documents can be deleted.',
        INVALID_PICTURE: 'Please upload a JPEG or PNG image.',

        INVALID_FILE_SIZE:
            'Invalid file size: the document must be greater than 0 bytes and below 50 MB.',

        INVALID_FILE_TYPE:
            'Invalid file type: only PDF, JPEG, and PNG documents are allowed.',
    },

    S3: {
        UNEXPECTED: 'An unexpected storage error occurred.',
    },
    PROFILE: {
        LOCKED: 'Approved counselors cannot change their name or gender.',
        APPROVAL_REQUIRED:
            'Only approved counselors can edit professional details here.',
        UNKNOWN_LANGUAGE: 'Unknown language ID.',
        NOT_FOUND: {
            ar: 'الملف الشخصي غير موجود.',
            en: 'Profile not found.',
            es: 'Perfil no encontrado.',
            fr: 'Profil introuvable.',
        } satisfies LocalizedMessage,
        EXISTS: {
            ar: 'لديك ملف شخصي بالفعل.',
            en: 'You already have a profile.',
            es: 'Ya tienes un perfil.',
            fr: 'Vous avez déjà un profil.',
        } satisfies LocalizedMessage,
        EMPTY_UPDATE: {
            ar: 'أدخل حقلاً واحداً على الأقل لتحديث الملف الشخصي.',
            en: 'Provide at least one profile field to update.',
            es: 'Indica al menos un campo del perfil para actualizar.',
            fr: 'Indiquez au moins un champ du profil à modifier.',
        } satisfies LocalizedMessage,
    },
    PATIENT: {
        NOT_FOUND: {
            ar: 'المريض المطلوب غير موجود.',
            en: 'The requested patient does not exist.',
            es: 'El paciente solicitado no existe.',
            fr: "Le patient demandé n'existe pas.",
        } satisfies LocalizedMessage,

        UNKNOWN_SPECIALTY: {
            ar: 'معرّف التخصص غير معروف.',
            en: 'Unknown specialty ID.',
            es: 'ID de especialidad desconocido.',
            fr: 'Identifiant de spécialité inconnu.',
        } satisfies LocalizedMessage,

        UNKNOWN_LANGUAGE: {
            ar: 'معرّف اللغة غير معروف.',
            en: 'Unknown language ID.',
            es: 'ID de idioma desconocido.',
            fr: 'Identifiant de langue inconnu.',
        } satisfies LocalizedMessage,

        UNKNOWN_SPECIALTY_OR_LANGUAGE: {
            ar: 'معرّف التخصص أو اللغة غير معروف.',
            en: 'Unknown specialty or language ID.',
            es: 'ID de especialidad o idioma desconocido.',
            fr: 'Identifiant de spécialité ou de langue inconnu.',
        } satisfies LocalizedMessage,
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
