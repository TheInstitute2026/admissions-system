// Cell Rendering Helpers

export function renderCopyableCell(value, placeholder = '') {
    const div = document.createElement('div');
    div.className = 'cell-copy-wrapper';

    const textSpan = document.createElement('span');
    textSpan.textContent = value || placeholder;
    if (!value) textSpan.style.color = '#ccc';

    div.appendChild(textSpan);

    if (value) {
        const copyBtn = document.createElement('button');
        copyBtn.className = 'btn-copy';
        copyBtn.innerHTML = '📋'; // Clipboard Icon
        copyBtn.title = 'Copy to clipboard';
        copyBtn.onclick = (e) => {
            e.stopPropagation();
            let textToCopy = value;
            // Feature: If phone number starts with "Other", strip it for cleaner copy
            if (typeof textToCopy === 'string' && textToCopy.startsWith('Other')) {
                textToCopy = textToCopy.replace('Other', '').trim();
            }

            navigator.clipboard.writeText(textToCopy).then(() => {
                // Optional: Tooltip or feedback
                const originalText = copyBtn.innerHTML;
                copyBtn.innerHTML = '✔️';
                setTimeout(() => copyBtn.innerHTML = originalText, 1500);
            });
        };
        div.appendChild(copyBtn);
    }

    return div;
}

export function renderTextCell(value, placeholder = '', onBlur) {
    const div = document.createElement('div');
    div.className = 'cell-text';
    // READ ONLY: No contentEditable
    div.textContent = value || '';
    // Removed all listeners
    return div;
}

export function renderDateCell(value, onBlur) {
    const input = document.createElement('input');
    input.type = 'date';
    input.className = 'cell-date-input';
    input.style.border = 'none';
    input.style.background = 'transparent';
    input.style.width = '100%';
    input.style.fontFamily = 'inherit';
    input.style.fontSize = 'inherit';
    input.value = value || '';
    input.disabled = true; // READ ONLY
    // Removed listeners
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

    // Toggle Logic - DISABLED FOR READ ONLY
    /*
    function openMenu() {
        document.querySelectorAll('.custom-select-menu.open').forEach(el => el.classList.remove('open'));
        menu.classList.add('open');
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
    */
    // READ ONLY: No interaction.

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
    'Aptitude': 'bg-yellow',
    'Trade Fit Check': 'bg-orange',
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
    'Deferred / Not Placed': 'bg-red',
    'Dropped': 'bg-red',
    'Expelled': 'bg-red'
};

export const SKILL_READINESS_COLORS = {
    'Green': 'bg-green',
    'Amber': 'bg-yellow',
    'Red': 'bg-red'
};

export const COURSE_COLORS = {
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
    'Others': 'bg-gray'
};

export const HIRING_VOLUME_COLORS = {
    'Select...': 'bg-gray',
    'Low': 'bg-green',
    'Medium': 'bg-yellow',
    'High': 'bg-red'
};

export const RELATIONSHIP_STRENGTH_COLORS = {
    'New': 'bg-purple',
    'Cold': 'bg-blue',
    'Warm': 'bg-orange',
    'Strong': 'bg-green',
    'Ex-Employee': 'bg-gray',
    'Do Not Contact': 'bg-red'
};

export const ROLE_COLORS = {
    'HR': 'bg-purple',
    'Plant Head': 'bg-red',
    'QA': 'bg-yellow',
    'Maintenance': 'bg-orange',
    'Supervisor': 'bg-blue',
    'Other': 'bg-gray'
};

export const INTERVIEW_TYPE_COLORS = {
    'Trade Test': 'bg-orange',
    'Technical': 'bg-blue',
    'HR': 'bg-purple'
};

export const INTERVIEW_STATUS_COLORS = {
    'Resume Submitted': 'bg-gray',
    'Resume Under Review': 'bg-blue',
    'Resume Rejected': 'bg-red',
    'Resume Selected': 'bg-green',
    'Phone Interview': 'bg-purple',
    'Online Interview': 'bg-purple',
    'Aptitude Test': 'bg-yellow',
    'HR Interview': 'bg-orange',
    'Supervisor Interview': 'bg-orange',
    'Manager Interview': 'bg-teal',
    'Practical Interview': 'bg-pink',
    // Backward compatibility
    'Pending': 'bg-gray',
    'Selected': 'bg-green',
    'Rejected': 'bg-red',
    'Hold': 'bg-yellow'
};

export const MOU_STATUS_COLORS = {
    'Initiated': 'bg-blue',
    'Negotiating': 'bg-yellow',
    'Paused': 'bg-orange',
    'Signed': 'bg-green'
};
