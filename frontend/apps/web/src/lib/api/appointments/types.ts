export type UserAppointmentDto = {
    id: number;
    startTime: string;
    endTime: string;
    couselorId: number;
    patientId: number;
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
