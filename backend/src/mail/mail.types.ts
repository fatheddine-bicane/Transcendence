export type InviteEmailParams = {
    to: string;
    firstName: string;
    temporaryPassword: string;
};

export type AppointmentStartedEmailParams = {
    to: string;
    recipientName: string;
    otherPartyName: string;
    startTime: Date;
    endTime: Date;
    appointmentId: number;
};
