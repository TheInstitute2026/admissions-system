
// Cell Rendering Helpers

export function renderTextCell(value, placeholder = '', onBlur) {
    const div = document.createElement('div');
    div.className = 'cell-text';
    div.contentEditable = true;
    div.textContent = value || '';
    div.dataset.placeholder = placeholder;

    div.addEventListener('blur', () => {
        const newValue = div.textContent;
        if (newValue !== value) { // Basic dirty check
            onBlur && onBlur(newValue);
        }
    });

    // Handle Enter key to blur
    div.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            div.blur();
        }
    });

    return div;
}

export function renderDateCell(value, onBlur) {
    const input = document.createElement('input');
    input.type = 'date';
    input.className = 'cell-date-input'; // Need to ensure css supports this or inline style
    input.style.border = 'none';
    input.style.background = 'transparent';
    input.style.width = '100%';
    input.style.fontFamily = 'inherit';
    input.style.fontSize = 'inherit';
    input.value = value || '';

    input.addEventListener('blur', () => {
        const newValue = input.value;
        if (newValue !== value) {
            onBlur && onBlur(newValue);
        }
    });

    // Handle Enter to blur
    input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            input.blur();
        }
    });

    return input;
}

export function renderBadge(value, colorMap = {}) {
    const span = document.createElement('span');
    span.className = 'badge';

    // Determine color based on value or default to gray
    const colorClass = colorMap[value] || 'bg-gray';
    span.classList.add(colorClass);

    span.textContent = value;
    return span;
}


export function renderSelectCell(value, options, colorMap = {}, onChange) {
    const container = document.createElement('div');
    container.className = 'custom-select-container';

    // 1. Trigger Elem (Badge look)
    const trigger = document.createElement('div');
    trigger.className = 'badge custom-select-trigger ' + (colorMap[value] || 'bg-gray');
    trigger.textContent = value || 'Select...';
    // Add dropdown icon
    // trigger.innerHTML += ` <span style="opacity: 0.5; font-size: 10px; margin-left: 4px;">▼</span>`; 
    container.appendChild(trigger);

    // 2. Menu Elem
    const menu = document.createElement('div');
    menu.className = 'custom-select-menu';

    const optionKeys = Array.isArray(options) ? options : Object.keys(options);

    optionKeys.forEach(optValue => {
        const optionEl = document.createElement('div');
        optionEl.className = 'custom-option';
        if (optValue === value) optionEl.classList.add('selected');

        // Determine color for preview
        const optColor = colorMap[optValue] || 'bg-gray';

        // Inner HTML for the option (Mini badge + Text)
        // This mimics Notion's "Select" menu where you see the color tag
        optionEl.innerHTML = `
        <span class="option-preview badge ${optColor}">${optValue}</span>
     `;

        optionEl.addEventListener('click', (e) => {
            e.stopPropagation(); // Stop bubbling to document
            if (optValue !== value) {
                onChange && onChange(optValue);
                // Optimistic Update
                trigger.textContent = optValue;
                trigger.className = 'badge custom-select-trigger ' + optColor;
            }
            closeMenu();
        });

        menu.appendChild(optionEl);
    });

    container.appendChild(menu);

    // Toggle Logic
    function openMenu() {
        // Close all other open menus first (basic singleton pattern behavior via doc click)
        document.querySelectorAll('.custom-select-menu.open').forEach(el => el.classList.remove('open'));
        menu.classList.add('open');

        // Basic positioning check (if near bottom of screen, flip? - MVP skip)
    }

    function closeMenu() {
        menu.classList.remove('open');
    }

    trigger.addEventListener('click', (e) => {
        e.stopPropagation();
        if (menu.classList.contains('open')) {
            closeMenu();
        } else {
            openMenu();
        }
    });

    // Close on outside click is handled by a global listener in main.js or here?
    // Let's add a self-contained listener that attaches when open.
    // Actually, simpler to just listen on document globally.
    // For now, let's attach a document listener that we remove? 
    // Optimization: Just rely on bubbling. 

    return container;
}

// Global listener for closing menus
document.addEventListener('click', (e) => {
    if (!e.target.closest('.custom-select-container')) {
        document.querySelectorAll('.custom-select-menu.open').forEach(el => el.classList.remove('open'));
    }
});


// Maps from the requirements
export const STATUS_COLORS = {
    'Lead Received': 'bg-gray',
    'Contacted': 'bg-blue',
    'Counselling Done': 'bg-purple',
    'Aptitude / Trade Fit Check': 'bg-yellow',
    'Accepted': 'bg-green',
    'Waitlisted': 'bg-orange',
    'Rejected': 'bg-red',
    'Enrolled': 'bg-green',
};

export const STUDENT_STATUS_COLORS = {
    'In Training': 'bg-blue',
    'Trade-Test Ready': 'bg-yellow',
    'Trade-Test Passed': 'bg-green',
    'Placement Eligible': 'bg-purple',
    'Submitted': 'bg-orange',
    'Interview': 'bg-pink',
    'Offer': 'bg-teal',
    'Hired / Placed': 'bg-green-dark',
    'Deferred / Not Placed': 'bg-red'
};

export const SKILL_READINESS_COLORS = {
    'Green': 'bg-green',
    'Amber': 'bg-yellow',
    'Red': 'bg-red'
};

export const PROGRAM_COLORS = {
    'Welding': 'bg-orange',
    'Electrical': 'bg-blue',
};

export const SOURCE_COLORS = {
    'Instagram': 'bg-pink',
    'Referral': 'bg-blue',
    'Walk-in': 'bg-green',
};

export const YES_NO_COLORS = {
    'Yes': 'bg-green',
    'No': 'bg-orange',
    'false': 'bg-orange',
    'true': 'bg-green'
};

export const EMPLOYER_STATUS_COLORS = {
    'Company Identified': 'bg-gray',
    'First Contact': 'bg-blue',
    'Requirements Understood': 'bg-yellow',
    'Trade Test Aligned': 'bg-purple',
    'Hiring Partner': 'bg-green',
    'Dormant / Paused': 'bg-red',
};

export const INDUSTRY_COLORS = {
    'Manufacturing': 'bg-blue',
    'EPC': 'bg-orange',
    'Infra': 'bg-yellow',
    'O&G': 'bg-red',
    'Other': 'bg-gray'
};

export const HIRING_VOLUME_COLORS = {
    'Low': 'bg-green',
    'Medium': 'bg-yellow',
    'High': 'bg-red'
};

export const RELATIONSHIP_STRENGTH_COLORS = {
    'Cold': 'bg-blue',
    'Warm': 'bg-orange',
    'Strong': 'bg-green'
};

export const ROLE_COLORS = {
    'HR': 'bg-purple',
    'Plant Head': 'bg-red',
    'QA': 'bg-yellow',
    'Maintenance': 'bg-orange',
    'Supervisor': 'bg-blue'
};

export const INTERVIEW_TYPE_COLORS = {
    'Trade Test': 'bg-orange',
    'Technical': 'bg-blue',
    'HR': 'bg-purple'
};

export const INTERVIEW_OUTCOME_COLORS = {
    'Pending': 'bg-gray',
    'Selected': 'bg-green',
    'Rejected': 'bg-red',
    'Hold': 'bg-yellow'
};
