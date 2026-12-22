export type AppointmentPatientSummary = {
    firstName: string;
    lastName: string;
    profilePictureId: number | null;
    bio: string | null;
    gender: 'MALE' | 'FEMALE' | 'OTHER' | null;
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
