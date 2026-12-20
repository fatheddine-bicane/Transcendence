export type CounselorSlotDto = {
    slotId: number;
    startTime: string;
    endTime: string;
};

export type ListCounselorSlotsResult = {
    counselorSlots: CounselorSlotDto[];
};
