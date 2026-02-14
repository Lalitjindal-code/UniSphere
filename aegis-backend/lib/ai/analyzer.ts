export type AnalysisResult = {
    suggestedCategory: string;
    suggestedPriority: 'Low' | 'Medium' | 'High' | 'Urgent';
};

export function analyzeText(text: string): AnalysisResult {
    const lower = text.toLowerCase();

    // 1. Priority Logic
    let priority: 'Low' | 'Medium' | 'High' | 'Urgent' = 'Low'; // Default

    if (activeMatch(lower, ['fire', 'blood', 'explode', 'accident', 'dead', 'attack', 'suicide', 'collapse'])) {
        priority = 'Urgent';
    } else if (activeMatch(lower, ['broken', 'leak', 'fail', 'urgent', 'immediately', 'severe', 'ragging', 'harass'])) {
        priority = 'High';
    } else if (activeMatch(lower, ['slow', 'bad', 'dirty', 'noise', 'smell', 'delay'])) {
        priority = 'Medium';
    }

    // 2. Category Logic
    let category = 'Other';

    if (activeMatch(lower, ['wifi', 'internet', 'lan', 'network', 'signal', 'login', 'server', 'computer'])) {
        category = 'Connectivity'; // Custom valid for hackathon
    } else if (activeMatch(lower, ['food', 'mess', 'lunch', 'dinner', 'breakfast', 'roti', 'dal', 'hygiene', 'cockroach'])) {
        category = 'Food';
    } else if (activeMatch(lower, ['room', 'hostel', 'bed', 'water', 'electricity', 'bathroom', 'toilet', 'fan', 'light'])) {
        category = 'Hostel';
    } else if (activeMatch(lower, ['exam', 'class', 'course', 'professor', 'grade', 'marks', 'attendance', 'lab'])) {
        category = 'Academics';
    } else if (activeMatch(lower, ['road', 'building', 'wall', 'gate', 'bus', 'transport', 'parking'])) {
        category = 'Infrastructure';
    }

    return { suggestedCategory: category, suggestedPriority: priority };
}

function activeMatch(text: string, keywords: string[]): boolean {
    return keywords.some(keyword => text.includes(keyword));
}
