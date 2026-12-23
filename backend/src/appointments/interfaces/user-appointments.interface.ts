export type AppointmentPatientSummary = {
    firstName: string;
    lastName: string;
    profilePictureId: number | null;
    bio: string | null;
    gender: string | null;
    languages: string[];
    primaryConcern: string | null;
};

export type AppointmentCounselorSummary = {
    firstName: string;
    lastName: string;
    profilePictureId: number | null;
    title: string | null;
    bio: string | null;
    gender: string | null;
    expYears: number | null;
    price: number | null;
    specialties: string[];
    languages: string[];
};

export class UserAppointment {
    constructor(
        public readonly id: number,
        public readonly startTime: Date,
        public readonly endTime: Date,
        public readonly couselorId: number,
        public readonly patientId: number,
        public readonly patient?: AppointmentPatientSummary,
        public readonly counselor?: AppointmentCounselorSummary,
    ) {}
}
