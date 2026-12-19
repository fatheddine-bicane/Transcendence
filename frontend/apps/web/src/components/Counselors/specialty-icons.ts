import {
    BriefcaseBusiness,
    CloudRain,
    HeartHandshake,
    Sparkles,
    type LucideIcon,
} from 'lucide-react';

const SPECIALTY_ICONS: LucideIcon[] = [
    CloudRain,
    BriefcaseBusiness,
    HeartHandshake,
    Sparkles,
];

function specialtyIconFor(_name: string, index: number): LucideIcon {
    return SPECIALTY_ICONS[index % SPECIALTY_ICONS.length];
}

export { specialtyIconFor };
