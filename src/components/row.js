
import { renderTextCell, renderSelectCell, renderDateCell, renderCopyableCell, STATUS_COLORS, COURSE_COLORS, SOURCE_COLORS, STUDENT_STATUS_COLORS, SKILL_READINESS_COLORS, YES_NO_COLORS, EMPLOYER_STATUS_COLORS, INDUSTRY_COLORS, HIRING_VOLUME_COLORS, RELATIONSHIP_STRENGTH_COLORS, ROLE_COLORS, INTERVIEW_TYPE_COLORS, INTERVIEW_STATUS_COLORS, MOU_STATUS_COLORS } from './cells.js';
import { supabase } from '../supabase.js';

// Update a row in a specific table
async function updateRow(table, id, field, value) {
    if (!id) return;

    // Validation: Student Placement Prerequisites
    if (table === 'students' && field === 'status' && (value === 'Offer' || value === 'Hired / Placed')) {
        // Fetch full student to check prerequisites
        const { data: student, error: stuError } = await supabase
            .from('students')
            .select('skill_readiness, trade_test_result, safety_clearance, full_name')
            .eq('id', id)
            .single();

        if (stuError || !student) {
            console.error('Validation fetch failed', stuError);
            alert('Validation failed: Could not fetch student data.');
            return; // Stop update
        }

        console.log('DEBUG VALIDATION:', student);

        const missing = [];
        // Check Readiness: Must exist and NOT be 'Red'
        if (!student.skill_readiness || student.skill_readiness === 'Select...' || student.skill_readiness === 'Red') {
            missing.push(`Skill Readiness (Current: ${student.skill_readiness || 'None'})`);
        }

        // Check Trade Test: Must exist
        if (!student.trade_test_result) missing.push('Trade Test Result');

        // Check Safety: Must explicitly be 'Yes' or true
        // 'No' string is truthy, so !'No' checks failed previously.
        const isSafetyCleared = (student.safety_clearance === true || student.safety_clearance === 'Yes');
        if (!isSafetyCleared) missing.push(`Safety Clearance (Current: ${student.safety_clearance || 'None'})`);

        if (missing.length > 0) {
            alert(`🚫 Cannot move ${student.full_name} to '${value}'.\n\nThe following prerequisites are missing/failed:\n- ${missing.join('\n- ')}`);
            // We should ideally revert the UI change if it was optimistic, but here we just stop the DB update.
            // The UI dropdown might stick to the new value visually until refresh. 
            // Since we can't easily revert the select element from here without passing it in...
            // Users will see the error and know it didn't save. 
            // A refresh key or reload would be better, but acceptable for now.
            window.location.reload(); // Force reload to revert UI state
            return;
        }
    }

    const { error } = await supabase
        .from(table)
        .update({ [field]: value })
        .eq('id', id);

    if (error) {
        console.error(`Update failed for ${table}:`, error);
        alert('Update failed: ' + error.message);
        return;
    }

    // Logic to promote Applicant to Student
    if (table === 'applicants' && field === 'status' && value === 'Enrolled') {
        console.log('Attempting to enroll applicant:', id);

        // Fetch the full applicant data
        const { data: appData, error: fetchError } = await supabase
            .from('applicants')
            .select('*')
            .eq('id', id)
            .single();

        if (fetchError || !appData) {
            console.error('Failed to fetch applicant for promotion', fetchError);
            alert('Enrollment Failed: Could not fetch applicant data.');
            return;
        }

        // Check if student already exists
        const { data: existingStudent } = await supabase
            .from('students')
            .select('id')
            .eq('applicant_id', id)
            .maybeSingle(); // Use maybeSingle to avoid error if not found

        if (existingStudent) {
            alert('This applicant is already enrolled as a student.');
            return;
        }

        // Insert into students
        const { error: insertError } = await supabase
            .from('students')
            .insert([{
                applicant_id: id,
                full_name: appData.full_name,
                email: appData.email,
                phone: appData.phone,
                course: appData.course,
                status: 'Active',
                qualification: appData.qualification,
                work_experience: appData.work_experience,
                source: appData.source,
                notes: appData.notes
            }]);

        if (insertError) {
            console.error('Failed to create student record:', insertError);
            alert('Updated status but failed to create Student: ' + insertError.message + '\n\nCheck RLS policies!');
        } else {
            alert(`🎉 ${appData.full_name} has been enrolled as a Student!`);
        }
    }
}

export function renderRow(data, tableName = 'applicants', index = null) {
    const tr = document.createElement('tr');
    tr.dataset.id = data.id;

    // Helper to create update handler
    const handleUpdate = (field) => (value) => {
        // Validation Logic
        if (field === 'phone') {
            const cleanPhone = value.replace(/[^0-9+]/g, '');
            if (cleanPhone.length < 7) { // Minimal check
                alert("Please enter a valid phone number");
                return;
            }
        }
        updateRow(tableName, data.id, field, value);
    };

    if (tableName === 'employers') {
        // === EMPLOYER ROW ===

        // 1. Edit Action
        // 0. View Action Column (Eye)
        const viewTd = document.createElement('td');
        viewTd.style.textAlign = 'center';

        const detailsBtn = document.createElement('button');
        detailsBtn.className = 'btn-icon';
        detailsBtn.innerHTML = '👁️';
        detailsBtn.title = 'View Details';
        detailsBtn.style.background = 'none';
        detailsBtn.style.border = 'none';
        detailsBtn.style.cursor = 'pointer';
        detailsBtn.onclick = (e) => {
            e.stopPropagation();
            document.dispatchEvent(new CustomEvent('open-edit-drawer', { detail: { data, table: 'employers', index, readOnly: true } }));
        };
        viewTd.appendChild(detailsBtn);
        tr.appendChild(viewTd);

        // 1. Edit Action Column (Pencil)
        const editTd = document.createElement('td');
        editTd.style.textAlign = 'center';

        const editBtn = document.createElement('button');
        editBtn.className = 'btn-icon';
        editBtn.innerHTML = '✏️';
        editBtn.title = 'Edit Employer';
        editBtn.style.background = 'none';
        editBtn.style.border = 'none';
        editBtn.style.cursor = 'pointer';
        editBtn.onclick = (e) => {
            e.stopPropagation();
            document.dispatchEvent(new CustomEvent('open-edit-drawer', { detail: { data, table: 'employers', index } }));
        };
        editTd.appendChild(editBtn); // Edit only
        tr.appendChild(editTd);

        // 2. # ID
        const idTd = document.createElement('td');
        idTd.style.textAlign = 'center';
        idTd.style.color = 'var(--text-secondary)';
        idTd.textContent = (index !== null && index !== undefined) ? index : data.id;
        tr.appendChild(idTd);

        // 3. Company Name
        const nameTd = document.createElement('td');
        nameTd.appendChild(renderTextCell(data.company_name, 'Company Name')); // Read Only
        tr.appendChild(nameTd);

        // 3. Industry
        const industryTd = document.createElement('td');
        industryTd.appendChild(renderSelectCell(data.industry, INDUSTRY_COLORS, INDUSTRY_COLORS));
        tr.appendChild(industryTd);

        // 4. Location
        const locTd = document.createElement('td');
        locTd.appendChild(renderTextCell(data.location, 'Location'));
        tr.appendChild(locTd);

        // 4.1 Country
        const countryTd = document.createElement('td');
        countryTd.appendChild(renderTextCell(data.country, 'Country'));
        tr.appendChild(countryTd);

        // 5. Phone
        const phoneTd = document.createElement('td');
        // Fallback to phone_email if phone is empty (legacy data)
        const displayPhone = data.phone || data.phone_email || '';
        phoneTd.appendChild(renderCopyableCell(displayPhone, 'Phone'));
        tr.appendChild(phoneTd);

        // 5.1 Email
        const emailTd = document.createElement('td');
        emailTd.appendChild(renderCopyableCell(data.email, 'Email'));
        tr.appendChild(emailTd);

        // 6. Trade Needed
        const tradeTd = document.createElement('td');
        const tradeOptions = ['Welding', 'Electrical', 'Both', 'Other'];
        const tradeColors = { 'Welding': 'bg-orange', 'Electrical': 'bg-blue', 'Both': 'bg-purple', 'Other': 'bg-gray' };
        tradeTd.appendChild(renderSelectCell(data.trade_needed, tradeOptions, tradeColors));
        tr.appendChild(tradeTd);

        // 7. Hiring Volume
        const volTd = document.createElement('td');
        volTd.appendChild(renderSelectCell(data.hiring_volume, HIRING_VOLUME_COLORS, HIRING_VOLUME_COLORS));
        tr.appendChild(volTd);

        // 8. MoU Status
        const mouTd = document.createElement('td');
        mouTd.appendChild(renderSelectCell(data.mou_status, MOU_STATUS_COLORS, MOU_STATUS_COLORS));
        tr.appendChild(mouTd);

        // 9. Employer Status (Flow)
        const statusTd = document.createElement('td');
        statusTd.appendChild(renderSelectCell(data.employer_status, EMPLOYER_STATUS_COLORS, EMPLOYER_STATUS_COLORS));
        tr.appendChild(statusTd);

        // 10. Notes
        const notesTd = document.createElement('td');
        notesTd.appendChild(renderTextCell(data.notes, 'Enter Notes'));
        tr.appendChild(notesTd);

        // 11. Actions (View Connections)
        // We need to inject this BEFORE the delete button, so let's handle it as a cell
        // BUT the delete button is separate at the end. 
        // We will append a "View Contacts" button in a new cell or reuse one?
        // The header has a space. Let's add a small action button.
        // Actually, we can put it in the Name cell or a separate one? 
        // The implementation plan says "Add View/Add Contacts button".
        // Let's add a small button next to the name OR a specific column if we had one.
        // Let's add it to the Company Name cell for better UX.

        const viewBtn = document.createElement('button');
        viewBtn.textContent = '👥'; // Users icon
        viewBtn.title = 'View Connections';
        viewBtn.className = 'btn-icon'; // Need to ensure this class exists or use inline style
        viewBtn.style.marginLeft = '8px';
        viewBtn.style.cursor = 'pointer';
        viewBtn.style.background = 'none';
        viewBtn.style.border = 'none';
        viewBtn.style.fontSize = '1.2em';

        viewBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            // Dispatch custom event to switch view
            const event = new CustomEvent('view-employer-connections', {
                detail: { employerId: data.id, companyName: data.company_name }
            });
            document.dispatchEvent(event);
        });

        // Prepend to name td
        nameTd.style.display = 'flex';
        nameTd.style.alignItems = 'center';
        nameTd.style.justifyContent = 'flex-start';

        viewBtn.style.marginLeft = '0px';
        viewBtn.style.marginRight = '8px';

        nameTd.insertBefore(viewBtn, nameTd.firstChild);

    } else if (tableName === 'employer_connections' || tableName === 'global_connections') {
        // === EMPLOYER CONNECTIONS ROW (Shared Logic) ===
        // Determine actual table for updates
        const dbTable = 'employer_connections';

        // Re-make handleUpdate to use dbTable
        const handleDbUpdate = (field) => (value) => {
            // Phone Validation
            // Phone Validation
            if (field === 'phone') {
                const cleanPhone = value.replace(/[^0-9+]/g, '');
                if (cleanPhone.length < 7) {
                    alert("Please enter a valid phone number");
                    return;
                }
            }
            updateRow(dbTable, data.id, field, value);
        };

        // 1. Edit Action
        // 0. View Action Column (Eye)
        const viewTd = document.createElement('td');
        viewTd.style.textAlign = 'center';

        const detailsBtn = document.createElement('button');
        detailsBtn.className = 'btn-icon';
        detailsBtn.innerHTML = '👁️';
        detailsBtn.title = 'View Details';
        detailsBtn.style.background = 'none';
        detailsBtn.style.border = 'none';
        detailsBtn.style.cursor = 'pointer';
        detailsBtn.onclick = (e) => {
            e.stopPropagation();
            document.dispatchEvent(new CustomEvent('open-edit-drawer', { detail: { data, table: dbTable, index, readOnly: true } }));
        };
        viewTd.appendChild(detailsBtn);
        tr.appendChild(viewTd);

        // 1. Edit Action Column (Pencil)
        const editTd = document.createElement('td');
        editTd.style.textAlign = 'center';

        const editBtn = document.createElement('button');
        editBtn.className = 'btn-icon';
        editBtn.innerHTML = '✏️';
        editBtn.style.background = 'none';
        editBtn.style.border = 'none';
        editBtn.style.cursor = 'pointer';
        editBtn.onclick = (e) => {
            e.stopPropagation();
            document.dispatchEvent(new CustomEvent('open-edit-drawer', { detail: { data, table: dbTable, index } }));
        };
        editTd.appendChild(editBtn);
        tr.appendChild(editTd);

        // 2. # ID
        const idTd = document.createElement('td');
        idTd.style.textAlign = 'center';
        idTd.style.color = 'var(--text-secondary)';
        idTd.textContent = (index !== null && index !== undefined) ? index : data.id;
        tr.appendChild(idTd);

        // 3. Contact Name
        const nameTd = document.createElement('td');
        nameTd.appendChild(renderTextCell(data.contact_name, 'Name'));
        tr.appendChild(nameTd);

        // 3. Company Name (Standardized for all connection views)
        const compTd = document.createElement('td');
        let compName = 'Unknown';
        if (data.employers && data.employers.company_name) {
            compName = data.employers.company_name;
        } else if (typeof currentEmployerName !== 'undefined') {
            // Fallback for employer specific view if join is not explicit (though we added it)
            compName = currentEmployerName;
        }
        compTd.innerHTML = `<span style="font-weight:600; color:#444;">${compName}</span>`;
        tr.appendChild(compTd);

        // 3.1 Country (from Employer)
        const countryTd = document.createElement('td');
        let countryVal = 'Unknown';
        if (data.employers && data.employers.country) {
            countryVal = data.employers.country;
        }
        countryTd.appendChild(renderTextCell(countryVal, 'Country'));
        tr.appendChild(countryTd);

        // 4. Role
        const roleTd = document.createElement('td');
        roleTd.appendChild(renderSelectCell(data.role, ROLE_COLORS, ROLE_COLORS));
        tr.appendChild(roleTd);

        // 5. Phone
        const phoneTd = document.createElement('td');
        phoneTd.appendChild(renderCopyableCell(data.phone, 'Phone'));
        tr.appendChild(phoneTd);

        // 6. Email
        const emailTd = document.createElement('td');
        emailTd.appendChild(renderCopyableCell(data.email, 'Email'));
        tr.appendChild(emailTd);

        // 7. LinkedIn
        const linkedinTd = document.createElement('td');
        linkedinTd.appendChild(renderTextCell(data.linkedin, 'LinkedIn URL'));
        tr.appendChild(linkedinTd);

        // 8. Relationship Strength
        const relTd = document.createElement('td');
        relTd.appendChild(renderSelectCell(data.relationship_strength, RELATIONSHIP_STRENGTH_COLORS, RELATIONSHIP_STRENGTH_COLORS));
        tr.appendChild(relTd);

        // 9. Last Contacted Date
        const dateTd = document.createElement('td');
        dateTd.appendChild(renderDateCell(data.last_contacted_date));
        tr.appendChild(dateTd);

        // 10. Notes
        const notesTd = document.createElement('td');
        notesTd.appendChild(renderTextCell(data.notes, 'Notes'));
        tr.appendChild(notesTd);

    } else if (tableName === 'students') {
        // === STUDENT ROW ===

        // 1. # ID
        // 1. # ID
        // 1. Edit Action
        // 0. View Action Column (Eye)
        const viewTd = document.createElement('td');
        viewTd.style.textAlign = 'center';

        const detailsBtn = document.createElement('button');
        detailsBtn.className = 'btn-icon';
        detailsBtn.innerHTML = '👁️';
        detailsBtn.title = 'View Details';
        detailsBtn.style.background = 'none';
        detailsBtn.style.border = 'none';
        detailsBtn.style.cursor = 'pointer';
        detailsBtn.onclick = (e) => {
            e.stopPropagation();
            document.dispatchEvent(new CustomEvent('open-edit-drawer', { detail: { data, table: 'students', index, readOnly: true } }));
        };
        viewTd.appendChild(detailsBtn);
        tr.appendChild(viewTd);

        // 1. Edit Action Column (Pencil)
        const editTd = document.createElement('td');
        editTd.style.textAlign = 'center';

        const editBtn = document.createElement('button');
        editBtn.className = 'btn-icon';
        editBtn.innerHTML = '✏️';
        editBtn.style.background = 'none';
        editBtn.style.border = 'none';
        editBtn.style.cursor = 'pointer';
        editBtn.onclick = (e) => {
            e.stopPropagation();
            document.dispatchEvent(new CustomEvent('open-edit-drawer', { detail: { data, table: 'students', index } }));
        };
        editTd.appendChild(editBtn);
        tr.appendChild(editTd);

        // 2. # ID
        const idTd = document.createElement('td');
        idTd.style.textAlign = 'center';
        idTd.style.color = 'var(--text-secondary)';
        idTd.textContent = (index !== null && index !== undefined) ? index : data.id;
        tr.appendChild(idTd);

        // 3. Name
        const nameTd = document.createElement('td');

        // Inner wrapper for layout
        const nameWrapper = document.createElement('div');
        nameWrapper.style.display = 'flex';
        nameWrapper.style.alignItems = 'center';
        nameWrapper.style.width = '100%';
        nameWrapper.style.height = '100%';
        nameWrapper.style.overflow = 'hidden';

        const nameText = renderTextCell(data.full_name, 'Name');
        nameText.style.flex = '1';
        nameWrapper.appendChild(nameText);

        nameTd.appendChild(nameWrapper);

        tr.appendChild(nameTd);

        // 4. Course
        const courseTd = document.createElement('td');
        courseTd.appendChild(renderSelectCell(data.course || data.Course || data.program, COURSE_COLORS, COURSE_COLORS));
        tr.appendChild(courseTd);

        // 5. Batch
        const batchTd = document.createElement('td');
        batchTd.appendChild(renderTextCell(data.batch, 'Batch'));
        tr.appendChild(batchTd);

        // 6. Status (Student Workflow)
        const statusTd = document.createElement('td');
        statusTd.appendChild(renderSelectCell(data.status, import.meta.definedParameters ? STUDENT_STATUS_COLORS : STUDENT_STATUS_COLORS, STUDENT_STATUS_COLORS));
        tr.appendChild(statusTd);

        // 7. Bay Number
        const bayTd = document.createElement('td');
        bayTd.appendChild(renderTextCell(data.bay_number, 'Bay'));
        tr.appendChild(bayTd);

        // 8. Instructor
        const instrTd = document.createElement('td');
        instrTd.appendChild(renderTextCell(data.instructor, 'Instr.'));
        tr.appendChild(instrTd);

        // 9. Attendance %
        const attTd = document.createElement('td');
        attTd.appendChild(renderTextCell(data.attendance_pct, '%'));
        tr.appendChild(attTd);

        // 10. Skill Readiness
        const skillTd = document.createElement('td');
        skillTd.appendChild(renderSelectCell(data.skill_readiness, SKILL_READINESS_COLORS, SKILL_READINESS_COLORS));
        tr.appendChild(skillTd);

        // 11. Trade Test Result
        const testTd = document.createElement('td');
        testTd.appendChild(renderTextCell(data.trade_test_result, 'Result'));
        tr.appendChild(testTd);

        // 12. Safety Clearance (Boolean)
        const safetyTd = document.createElement('td');
        const safeLabel = data.safety_clearance ? 'Yes' : 'No';
        safetyTd.appendChild(renderSelectCell(safeLabel, YES_NO_COLORS, YES_NO_COLORS));
        tr.appendChild(safetyTd);

        // 13. Notes
        const notesTd = document.createElement('td');
        notesTd.appendChild(renderTextCell(data.notes, 'Enter Notes'));
        tr.appendChild(notesTd);

    } else if (tableName === 'placement_events') {
        // === PLACEMENT EVENT ROW ===

        // 1. Edit Action
        // 0. View Action Column (Eye)
        const viewTd = document.createElement('td');
        viewTd.style.textAlign = 'center';

        const detailsBtn = document.createElement('button');
        detailsBtn.className = 'btn-icon';
        detailsBtn.innerHTML = '👁️';
        detailsBtn.title = 'View Details';
        detailsBtn.style.background = 'none';
        detailsBtn.style.border = 'none';
        detailsBtn.style.cursor = 'pointer';
        detailsBtn.onclick = (e) => {
            e.stopPropagation();
            document.dispatchEvent(new CustomEvent('open-edit-drawer', { detail: { data, table: 'placement_events', index, readOnly: true } }));
        };
        viewTd.appendChild(detailsBtn);
        tr.appendChild(viewTd);

        // 1. Edit Action Column (Pencil)
        const editTd = document.createElement('td');
        editTd.style.textAlign = 'center';

        const editBtn = document.createElement('button');
        editBtn.className = 'btn-icon';
        editBtn.innerHTML = '✏️';
        editBtn.style.background = 'none';
        editBtn.style.border = 'none';
        editBtn.style.cursor = 'pointer';
        editBtn.onclick = (e) => {
            e.stopPropagation();
            document.dispatchEvent(new CustomEvent('open-edit-drawer', { detail: { data, table: 'placement_events', index } }));
        };
        editTd.appendChild(editBtn);
        tr.appendChild(editTd);

        // 2. # ID
        const idTd = document.createElement('td');
        idTd.style.textAlign = 'center';
        idTd.style.color = 'var(--text-secondary)';
        idTd.textContent = (index !== null && index !== undefined) ? index : data.id;
        tr.appendChild(idTd);

        // 2. Student Name
        const stuTd = document.createElement('td');
        let stuName = 'ID: ' + data.student_id;
        if (data.students && data.students.full_name) {
            stuName = data.students.full_name;
        }
        stuTd.textContent = stuName;
        // Make it look read-only but prominent
        stuTd.style.fontWeight = '500';
        tr.appendChild(stuTd);

        // 3. Employer
        const empTd = document.createElement('td');
        let empName = 'ID: ' + data.employer_id;
        if (data.employers && data.employers.company_name) {
            empName = data.employers.company_name;
        }
        empTd.textContent = empName;
        tr.appendChild(empTd);

        // 5. Role
        const roleTd = document.createElement('td');
        roleTd.appendChild(renderTextCell(data.role, 'Role'));
        tr.appendChild(roleTd);

        // 6. Type
        const typeTd = document.createElement('td');
        typeTd.appendChild(renderSelectCell(data.interview_type, INTERVIEW_TYPE_COLORS, INTERVIEW_TYPE_COLORS));
        tr.appendChild(typeTd);

        // 7. Outcome (was Status) -> Dropdown
        const outTd = document.createElement('td');
        outTd.appendChild(renderSelectCell(data.outcome, INTERVIEW_STATUS_COLORS, INTERVIEW_STATUS_COLORS));
        tr.appendChild(outTd);

        // 8. Status (was Outcome) -> Text
        const resTd = document.createElement('td');
        resTd.appendChild(renderTextCell(data.status, '--'));
        tr.appendChild(resTd);

        // 9. Offer Salary
        const salTd = document.createElement('td');
        salTd.appendChild(renderTextCell(data.offer_salary, '--'));
        tr.appendChild(salTd);

        // 10. Start Date (was Joining Date)
        const joinTd = document.createElement('td');
        joinTd.appendChild(renderTextCell(data.start_date, 'YYYY-MM-DD'));
        tr.appendChild(joinTd);

        // 10. Feedback
        const feedTd = document.createElement('td');
        feedTd.appendChild(renderTextCell(data.feedback, 'Feedback'));
        tr.appendChild(feedTd);

        // 11. Notes
        const noteTd = document.createElement('td');
        noteTd.appendChild(renderTextCell(data.notes, 'Notes'));
        tr.appendChild(noteTd);

    } else {
        // === APPLICANT ROW (Existing Logic) ===
        // 1. Edit Action
        // 0. View Action Column (Eye)
        const viewTd = document.createElement('td');
        viewTd.style.textAlign = 'center';

        const detailsBtn = document.createElement('button');
        detailsBtn.className = 'btn-icon';
        detailsBtn.innerHTML = '👁️';
        detailsBtn.title = 'View Details';
        detailsBtn.style.background = 'none';
        detailsBtn.style.border = 'none';
        detailsBtn.style.cursor = 'pointer';
        detailsBtn.onclick = (e) => {
            e.stopPropagation();
            document.dispatchEvent(new CustomEvent('open-edit-drawer', { detail: { data, table: 'applicants', index, readOnly: true } }));
        };
        viewTd.appendChild(detailsBtn);
        tr.appendChild(viewTd);

        // 1. Edit Action Column (Pencil)
        const editTd = document.createElement('td');
        editTd.style.textAlign = 'center';

        const editBtn = document.createElement('button');
        editBtn.className = 'btn-icon';
        editBtn.innerHTML = '✏️';
        editBtn.style.background = 'none';
        editBtn.style.border = 'none';
        editBtn.style.cursor = 'pointer';
        editBtn.onclick = (e) => {
            e.stopPropagation();
            document.dispatchEvent(new CustomEvent('open-edit-drawer', { detail: { data, table: 'applicants', index } }));
        };
        editTd.appendChild(editBtn);
        tr.appendChild(editTd);

        // 2. ID
        const idTd = document.createElement('td');
        idTd.style.textAlign = 'center';
        idTd.style.color = 'var(--text-secondary)';
        idTd.textContent = (index !== null && index !== undefined) ? index : data.id;
        tr.appendChild(idTd);

        // 3. Full Name
        const nameTd = document.createElement('td');
        const nameVal = data.full_name === 'Enter Name' ? '' : data.full_name;
        nameTd.appendChild(renderTextCell(nameVal, 'Enter Name'));
        tr.appendChild(nameTd);

        // 4. Status
        const statusTd = document.createElement('td');
        statusTd.appendChild(renderSelectCell(data.status, STATUS_COLORS, STATUS_COLORS));
        tr.appendChild(statusTd);

        // 5. Phone
        const phoneTd = document.createElement('td');
        phoneTd.appendChild(renderCopyableCell(data.phone, ''));
        tr.appendChild(phoneTd);

        // 6. Email
        const emailTd = document.createElement('td');
        emailTd.appendChild(renderCopyableCell(data.email, ''));
        tr.appendChild(emailTd);

        // 7. Course 
        const courseTd = document.createElement('td');
        courseTd.appendChild(renderSelectCell(data.course || data.Course || data.program, COURSE_COLORS, COURSE_COLORS));
        tr.appendChild(courseTd);

        // 8. Qualification
        const eduTd = document.createElement('td');
        eduTd.appendChild(renderTextCell(data.qualification, 'Enter Qual.'));
        tr.appendChild(eduTd);

        // 9. Prior Experience (Boolean)
        const expTd = document.createElement('td');
        const currentLabel = data.work_experience ? 'Yes' : 'No';
        const expColorMap = { 'Yes': 'bg-green', 'No': 'bg-orange' };
        expTd.appendChild(renderSelectCell(currentLabel, ['Yes', 'No'], expColorMap));
        tr.appendChild(expTd);

        // 10. Source
        const sourceTd = document.createElement('td');
        sourceTd.appendChild(renderSelectCell(data.source, SOURCE_COLORS, SOURCE_COLORS));
        tr.appendChild(sourceTd);

        // 11. Notes
        const notesTd = document.createElement('td');
        notesTd.appendChild(renderTextCell(data.notes, 'Enter Notes'));
        tr.appendChild(notesTd);
    }

    // Delete Action (Common)
    const actionTd = document.createElement('td');
    actionTd.style.textAlign = 'center';

    const delBtn = document.createElement('button');
    delBtn.className = 'btn-delete';
    delBtn.innerHTML = '×'; // Times symbol
    delBtn.title = 'Delete Record';

    delBtn.addEventListener('click', async (e) => {
        e.stopPropagation();

        // Fix table name for global view
        const dbTableForDelete = (tableName === 'global_connections') ? 'employer_connections' : tableName;

        if (confirm('Are you sure you want to delete this record? [' + data.id + ']')) {
            const { data: deleted, error } = await supabase
                .from(dbTableForDelete)
                .delete()
                .eq('id', data.id)
                .select();

            if (error) {
                alert('Delete failed: ' + error.message);
                console.error(error);
            } else if (!deleted || deleted.length === 0) {
                alert('Delete failed: Record not found or permission denied.');
            } else {
                // Remove from UI immediately
                const tbody = tr.parentElement;
                tr.remove();

                // Re-calculate indices for remaining rows
                if (tbody) {
                    const rows = tbody.querySelectorAll('tr');
                    rows.forEach((row, idx) => {
                        // Index is now the 3rd column (View, Edit, ID)
                        const indexCell = row.querySelector('td:nth-child(3)');
                        if (indexCell) {
                            indexCell.textContent = idx + 1;
                        }
                    });
                    // Check if empty
                    if (rows.length === 0) {
                        const emptyRow = document.createElement('tr');
                        emptyRow.innerHTML = '<td colspan="12" style="text-align: center; color: #999; padding: 20px;">No records found.</td>';
                        tbody.appendChild(emptyRow);
                    }
                }
            }
        }
    });

    actionTd.appendChild(delBtn);
    tr.appendChild(actionTd);

    return tr;
}
