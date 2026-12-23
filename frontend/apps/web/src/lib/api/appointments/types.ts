export type AppointmentPatientSummary = {
    firstName: string;
    lastName: string;
    profilePictureId: number | null;
    bio: string | null;
    gender: 'MALE' | 'FEMALE' | 'OTHER' | null;
    languages: string[];
    primaryConcern: string | null;
};

export type AppointmentCounselorSummary = {
    firstName: string;
    lastName: string;
    profilePictureId: number | null;
    title: string | null;
    bio: string | null;
    gender: 'MALE' | 'FEMALE' | 'OTHER' | null;
    expYears: number | null;
    price: number | null;
    specialties: string[];
    languages: string[];
};

export type UserAppointmentDto = {
    id: number;
    startTime: string;
    endTime: string;
    couselorId: number;
    patientId: number;
    patient?: AppointmentPatientSummary;
    counselor?: AppointmentCounselorSummary;
};

export type ListMyAppointmentsResult = {
    userAppointments: UserAppointmentDto[];
};

export type CancelAppointmentResult = {
    appointement: { appointmentId: number };
};

export type BookAppointmentResult = {
    appointement: { appointmentId: number };
};

export type JoinAppointmentResult = {
    meetLink: string;
    created: boolean;
};

export type ChatMessageSenderDto = {
    id: number;
    first_name: string;
    last_name: string;
};

export type ChatMessageDto = {
    id: number;
    sender_id: number;
    appointment_id: number;
    content: string;
    created_at: string;
    sender: ChatMessageSenderDto;
};

export type ListAppointmentMessagesResult = {
    messages: ChatMessageDto[];
    nextCursor: number | null;
    hasMore: boolean;
};
