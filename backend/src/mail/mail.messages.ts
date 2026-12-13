import type { LocalizedMessage } from '../common/constants/error-messages.js';
import type { SupportedLanguage } from '../auth/utils/locale.js';

type ConfirmEmailCopy = {
    subject: LocalizedMessage;
    greeting: LocalizedMessage;
    body: LocalizedMessage;
    expires: LocalizedMessage;
};

type PasswordResetCopy = {
    subject: LocalizedMessage;
    greeting: LocalizedMessage;
    body: LocalizedMessage;
    expires: LocalizedMessage;
};

const CONFIRM_EMAIL_COPY: ConfirmEmailCopy = {
    subject: {
        ar: 'أكد بريدك الإلكتروني على Nafs',
        en: 'Confirm your Nafs email',
        es: 'Confirma tu correo de Nafs',
        fr: 'Confirmez votre e-mail Nafs',
    },
    greeting: {
        ar: 'مرحباً {{firstName}}،',
        en: 'Hi {{firstName}},',
        es: 'Hola {{firstName}},',
        fr: 'Bonjour {{firstName}},',
    },
    body: {
        ar: 'شكراً لتسجيلك. أكّد بريدك الإلكتروني للمتابعة:',
        en: 'Thanks for signing up. Confirm your email to continue:',
        es: 'Gracias por registrarte. Confirma tu correo para continuar:',
        fr: 'Merci pour votre inscription. Confirmez votre e-mail pour continuer :',
    },
    expires: {
        ar: 'تنتهي صلاحية هذا الرابط خلال 24 ساعة.',
        en: 'This link expires in 24 hours.',
        es: 'Este enlace caduca en 24 horas.',
        fr: 'Ce lien expire dans 24 heures.',
    },
};

const PASSWORD_RESET_COPY: PasswordResetCopy = {
    subject: {
        ar: 'إعادة تعيين كلمة مرور Nafs',
        en: 'Reset your Nafs password',
        es: 'Restablece tu contraseña de Nafs',
        fr: 'Réinitialisez votre mot de passe Nafs',
    },
    greeting: {
        ar: 'مرحباً {{firstName}}،',
        en: 'Hi {{firstName}},',
        es: 'Hola {{firstName}},',
        fr: 'Bonjour {{firstName}},',
    },
    body: {
        ar: 'تلقينا طلباً لإعادة تعيين كلمة المرور. افتح هذا الرابط لاختيار كلمة مرور جديدة:',
        en: 'We received a request to reset your password. Open this link to choose a new one:',
        es: 'Recibimos una solicitud para restablecer tu contraseña. Abre este enlace para elegir una nueva:',
        fr: 'Nous avons reçu une demande de réinitialisation de mot de passe. Ouvrez ce lien pour en choisir un nouveau :',
    },
    expires: {
        ar: 'تنتهي صلاحية هذا الرابط خلال ساعة واحدة إذا لم تطلب ذلك، يمكنك تجاهل هذا البريد.',
        en: 'This link expires in 1 hour. If you did not ask for this, you can ignore this email.',
        es: 'Este enlace caduca en 1 hora. Si no lo solicitaste, puedes ignorar este correo.',
        fr: "Ce lien expire dans 1 heure. Si vous n'avez pas fait cette demande, ignorez cet e-mail.",
    },
};

function fill(template: string, firstName: string): string {
    return template.replaceAll('{{firstName}}', firstName);
}

function confirmEmailContent(
    locale: SupportedLanguage,
    firstName: string,
    confirmUrl: string,
): { subject: string; text: string } {
    return {
        subject: CONFIRM_EMAIL_COPY.subject[locale],
        text: [
            fill(CONFIRM_EMAIL_COPY.greeting[locale], firstName),
            '',
            CONFIRM_EMAIL_COPY.body[locale],
            confirmUrl,
            '',
            CONFIRM_EMAIL_COPY.expires[locale],
        ].join('\n'),
    };
}

function passwordResetContent(
    locale: SupportedLanguage,
    firstName: string,
    resetUrl: string,
) {
    return {
        subject: PASSWORD_RESET_COPY.subject[locale],
        text: [
            fill(PASSWORD_RESET_COPY.greeting[locale], firstName),
            '',
            PASSWORD_RESET_COPY.body[locale],
            resetUrl,
            '',
            PASSWORD_RESET_COPY.expires[locale],
        ].join('\n'),
    };
}

export { confirmEmailContent, passwordResetContent };
