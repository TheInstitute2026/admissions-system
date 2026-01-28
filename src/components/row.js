
import { renderTextCell, renderSelectCell, renderDateCell, STATUS_COLORS, PROGRAM_COLORS, SOURCE_COLORS, STUDENT_STATUS_COLORS, SKILL_READINESS_COLORS, YES_NO_COLORS, EMPLOYER_STATUS_COLORS, INDUSTRY_COLORS, HIRING_VOLUME_COLORS, RELATIONSHIP_STRENGTH_COLORS, ROLE_COLORS, INTERVIEW_TYPE_COLORS, INTERVIEW_OUTCOME_COLORS } from './cells.js';
import { supabase } from '../supabase.js';

// Update a row in a specific table
async function updateRow(table, id, field, value) {
    if (!id) return;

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
                program: appData.program,
                status: 'Active',
                education_level: appData.education_level,
                prior_experience: appData.prior_experience,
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
            const cleanPhone = value.replace(/\D/g, '');
            if (cleanPhone.length !== 10) {
                alert("Phone number must be 10 digits");
                return;
            }
        }
        updateRow(tableName, data.id, field, value);
    };

    if (tableName === 'employers') {
        // === EMPLOYER ROW ===

        // 1. # ID
        const idTd = document.createElement('td');
        idTd.style.textAlign = 'center';
        idTd.style.color = 'var(--text-secondary)';
        idTd.textContent = (index !== null && index !== undefined) ? index : data.id;
        tr.appendChild(idTd);

        // 2. Company Name
        const nameTd = document.createElement('td');
        nameTd.appendChild(renderTextCell(data.company_name, 'Company Name', handleUpdate('company_name')));
        tr.appendChild(nameTd);

        // 3. Industry
        const industryTd = document.createElement('td');
        industryTd.appendChild(renderSelectCell(data.industry, INDUSTRY_COLORS, INDUSTRY_COLORS, handleUpdate('industry')));
        tr.appendChild(industryTd);

        // 4. Location
        const locTd = document.createElement('td');
        locTd.appendChild(renderTextCell(data.location, 'Location', handleUpdate('location')));
        tr.appendChild(locTd);

        // 5. Phone / Email
        const contactTd = document.createElement('td');
        contactTd.appendChild(renderTextCell(data.phone_email, 'Contact Info', handleUpdate('phone_email')));
        tr.appendChild(contactTd);

        // 6. Trade Needed
        const tradeTd = document.createElement('td');
        // Simple select or text? Let's use generic colors for now or program colors
        // Reuse PROGRAM_COLORS for common trades + add others? 
        // Let's just use text for flexibility or a simple select if strictly defined. 
        // Implementation plan said Enum/Text. Let's use Select with simple map.
        const tradeOptions = ['Welding', 'Electrical', 'Both', 'Other'];
        const tradeColors = { 'Welding': 'bg-orange', 'Electrical': 'bg-blue', 'Both': 'bg-purple', 'Other': 'bg-gray' };
        tradeTd.appendChild(renderSelectCell(data.trade_needed, tradeOptions, tradeColors, handleUpdate('trade_needed')));
        tr.appendChild(tradeTd);

        // 7. Hiring Volume
        const volTd = document.createElement('td');
        volTd.appendChild(renderSelectCell(data.hiring_volume, HIRING_VOLUME_COLORS, HIRING_VOLUME_COLORS, handleUpdate('hiring_volume')));
        tr.appendChild(volTd);

        // 8. MoU Status
        const mouTd = document.createElement('td');
        mouTd.appendChild(renderTextCell(data.mou_status, 'MoU/Agmt', handleUpdate('mou_status')));
        tr.appendChild(mouTd);

        // 9. Employer Status (Flow)
        const statusTd = document.createElement('td');
        statusTd.appendChild(renderSelectCell(data.employer_status, EMPLOYER_STATUS_COLORS, EMPLOYER_STATUS_COLORS, handleUpdate('employer_status')));
        tr.appendChild(statusTd);

        // 10. Actions (View Connections)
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

        // Append to name td
        nameTd.style.display = 'flex';
        nameTd.style.alignItems = 'center';
        nameTd.style.justifyContent = 'flex-start'; // Changed from space-between
        nameTd.style.gap = '8px'; // Add gap
        nameTd.appendChild(viewBtn);

    } else if (tableName === 'employer_connections' || tableName === 'global_connections') {
        // === EMPLOYER CONNECTIONS ROW (Shared Logic) ===
        // Determine actual table for updates
        const dbTable = 'employer_connections';

        // Re-make handleUpdate to use dbTable
        const handleDbUpdate = (field) => (value) => {
            // Phone Validation
            if (field === 'phone') {
                const cleanPhone = value.replace(/\D/g, '');
                if (cleanPhone.length !== 10) {
                    alert("Phone number must be 10 digits");
                    return;
                }
            }
            updateRow(dbTable, data.id, field, value);
        };

        // 1. # ID
        const idTd = document.createElement('td');
        idTd.style.textAlign = 'center';
        idTd.style.color = 'var(--text-secondary)';
        idTd.textContent = (index !== null && index !== undefined) ? index : data.id;
        tr.appendChild(idTd);

        // 2. Contact Name
        const nameTd = document.createElement('td');
        nameTd.appendChild(renderTextCell(data.contact_name, 'Name', handleDbUpdate('contact_name')));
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

        // 4. Role
        const roleTd = document.createElement('td');
        roleTd.appendChild(renderSelectCell(data.role, ROLE_COLORS, ROLE_COLORS, handleDbUpdate('role')));
        tr.appendChild(roleTd);

        // 5. Phone
        const phoneTd = document.createElement('td');
        phoneTd.appendChild(renderTextCell(data.phone, 'Phone', handleDbUpdate('phone')));
        tr.appendChild(phoneTd);

        // 6. Email
        const emailTd = document.createElement('td');
        emailTd.appendChild(renderTextCell(data.email, 'Email', handleDbUpdate('email')));
        tr.appendChild(emailTd);

        // 7. LinkedIn
        const linkedinTd = document.createElement('td');
        linkedinTd.appendChild(renderTextCell(data.linkedin, 'LinkedIn URL', handleDbUpdate('linkedin')));
        tr.appendChild(linkedinTd);

        // 8. Relationship Strength
        const relTd = document.createElement('td');
        relTd.appendChild(renderSelectCell(data.relationship_strength, RELATIONSHIP_STRENGTH_COLORS, RELATIONSHIP_STRENGTH_COLORS, handleDbUpdate('relationship_strength')));
        tr.appendChild(relTd);

        // 9. Last Contacted Date
        const dateTd = document.createElement('td');
        dateTd.appendChild(renderDateCell(data.last_contacted_date, handleDbUpdate('last_contacted_date')));
        tr.appendChild(dateTd);

        // 10. Notes
        const notesTd = document.createElement('td');
        notesTd.appendChild(renderTextCell(data.notes, 'Notes', handleDbUpdate('notes')));
        tr.appendChild(notesTd);

    } else if (tableName === 'students') {
        // === STUDENT ROW ===

        // 1. # ID
        // 1. # ID
        const idTd = document.createElement('td');
        idTd.style.textAlign = 'center';
        idTd.style.color = 'var(--text-secondary)';
        idTd.textContent = (index !== null && index !== undefined) ? index : data.id;
        tr.appendChild(idTd);

        // 2. Name
        const nameTd = document.createElement('td');
        // If we want to allow editing name here:
        nameTd.appendChild(renderTextCell(data.full_name, 'Name', handleUpdate('full_name')));
        nameTd.style.display = 'flex';
        nameTd.style.alignItems = 'center';
        nameTd.style.justifyContent = 'flex-start';
        nameTd.style.gap = '8px';
        tr.appendChild(nameTd);

        // 3. Program
        const programTd = document.createElement('td');
        programTd.appendChild(renderSelectCell(data.program, PROGRAM_COLORS, PROGRAM_COLORS, handleUpdate('program')));
        tr.appendChild(programTd);

        // 4. Batch
        const batchTd = document.createElement('td');
        batchTd.appendChild(renderTextCell(data.batch, 'Batch', handleUpdate('batch')));
        tr.appendChild(batchTd);

        // 5. Status (Student Workflow)
        const statusTd = document.createElement('td');
        // Import new colors if needed, for now reuse STATUS_COLORS or define specific one
        // We need to import STUDENT_STATUS_COLORS from cells.js (need to add import at top)
        // Assuming we update imports!
        // We will pass the student colors map
        statusTd.appendChild(renderSelectCell(data.status, import.meta.definedParameters ? STUDENT_STATUS_COLORS : STUDENT_STATUS_COLORS, STUDENT_STATUS_COLORS, handleUpdate('status')));
        tr.appendChild(statusTd);

        // 6. Bay Number
        const bayTd = document.createElement('td');
        bayTd.appendChild(renderTextCell(data.bay_number, 'Bay', handleUpdate('bay_number')));
        tr.appendChild(bayTd);

        // 7. Instructor
        const instrTd = document.createElement('td');
        instrTd.appendChild(renderTextCell(data.instructor, 'Instr.', handleUpdate('instructor')));
        tr.appendChild(instrTd);

        // 8. Attendance %
        const attTd = document.createElement('td');
        attTd.appendChild(renderTextCell(data.attendance_pct, '%', handleUpdate('attendance_pct')));
        tr.appendChild(attTd);

        // 9. Skill Readiness (Green/Amber/Red)
        const skillTd = document.createElement('td');
        skillTd.appendChild(renderSelectCell(data.skill_readiness, SKILL_READINESS_COLORS, SKILL_READINESS_COLORS, handleUpdate('skill_readiness')));
        tr.appendChild(skillTd);

        // 10. Trade Test Result
        const testTd = document.createElement('td');
        testTd.appendChild(renderTextCell(data.trade_test_result, 'Result', handleUpdate('trade_test_result')));
        tr.appendChild(testTd);

        // 11. Safety Clearance (Boolean)
        const safetyTd = document.createElement('td');
        const safeLabel = data.safety_clearance ? 'Yes' : 'No';
        safetyTd.appendChild(renderSelectCell(safeLabel, YES_NO_COLORS, YES_NO_COLORS, (newLabel) => {
            updateRow(tableName, data.id, 'safety_clearance', newLabel === 'Yes');
        }));
        tr.appendChild(safetyTd);

    } else if (tableName === 'placement_events') {
        // === PLACEMENT EVENT ROW ===

        // 1. # ID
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

        // 4. Role
        const roleTd = document.createElement('td');
        roleTd.appendChild(renderTextCell(data.role, 'Role', handleUpdate('role')));
        tr.appendChild(roleTd);

        // 4. Type
        const typeTd = document.createElement('td');
        typeTd.appendChild(renderSelectCell(data.interview_type, INTERVIEW_TYPE_COLORS, INTERVIEW_TYPE_COLORS, handleUpdate('interview_type')));
        tr.appendChild(typeTd);

        // 5. Outcome
        const outTd = document.createElement('td');
        outTd.appendChild(renderSelectCell(data.outcome, INTERVIEW_OUTCOME_COLORS, INTERVIEW_OUTCOME_COLORS, handleUpdate('outcome')));
        tr.appendChild(outTd);

        // 6. Offer Salary
        const salTd = document.createElement('td');
        salTd.appendChild(renderTextCell(data.offer_salary, '--', handleUpdate('offer_salary')));
        tr.appendChild(salTd);

        // 7. Joining Date
        const joinTd = document.createElement('td');
        // Simple text input for date for now
        joinTd.appendChild(renderTextCell(data.joining_date, 'YYYY-MM-DD', handleUpdate('joining_date')));
        tr.appendChild(joinTd);

        // 8. Feedback
        const feedTd = document.createElement('td');
        feedTd.appendChild(renderTextCell(data.feedback, 'Feedback', handleUpdate('feedback')));
        tr.appendChild(feedTd);

    } else {
        // === APPLICANT ROW (Existing Logic) ===
        // ID
        const idTd = document.createElement('td');
        idTd.style.textAlign = 'center';
        idTd.style.color = 'var(--text-secondary)';
        // Use data.id if index is null/undefined.
        idTd.textContent = (index !== null && index !== undefined) ? index : data.id;
        tr.appendChild(idTd);

        // Full Name
        const nameTd = document.createElement('td');
        const nameVal = data.full_name === 'Enter Name' ? '' : data.full_name;
        nameTd.appendChild(renderTextCell(nameVal, 'Enter Name', handleUpdate('full_name')));
        tr.appendChild(nameTd);

        // Status
        const statusTd = document.createElement('td');
        statusTd.appendChild(renderSelectCell(data.status, STATUS_COLORS, STATUS_COLORS, handleUpdate('status')));
        tr.appendChild(statusTd);

        // Phone
        const phoneTd = document.createElement('td');
        phoneTd.appendChild(renderTextCell(data.phone, 'Enter Phone', handleUpdate('phone')));
        tr.appendChild(phoneTd);

        // Email
        const emailTd = document.createElement('td');
        emailTd.appendChild(renderTextCell(data.email, 'Enter Email', handleUpdate('email')));
        tr.appendChild(emailTd);

        // Program 
        const programTd = document.createElement('td');
        programTd.appendChild(renderSelectCell(data.program, PROGRAM_COLORS, PROGRAM_COLORS, handleUpdate('program')));
        tr.appendChild(programTd);

        // Education Level
        const eduTd = document.createElement('td');
        eduTd.appendChild(renderTextCell(data.education_level, 'Enter Edu', handleUpdate('education_level')));
        tr.appendChild(eduTd);

        // Prior Experience (Boolean)
        const expTd = document.createElement('td');
        const currentLabel = data.prior_experience ? 'Yes' : 'No';

        // Define simple yes/no map locally if needed, or import
        const expColorMap = { 'Yes': 'bg-green', 'No': 'bg-orange' };

        const expSelect = renderSelectCell(currentLabel, ['Yes', 'No'], expColorMap, (newLabel) => {
            const boolVal = (newLabel === 'Yes');
            updateRow(tableName, data.id, 'prior_experience', boolVal);
        });

        expTd.appendChild(expSelect);
        tr.appendChild(expTd);

        // Source
        const sourceTd = document.createElement('td');
        sourceTd.appendChild(renderSelectCell(data.source, SOURCE_COLORS, SOURCE_COLORS, handleUpdate('source')));
        tr.appendChild(sourceTd);

        // Notes
        const notesTd = document.createElement('td');
        notesTd.appendChild(renderTextCell(data.notes, 'Enter Notes', handleUpdate('notes')));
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
                        const firstCell = row.querySelector('td:first-child');
                        if (firstCell) {
                            firstCell.textContent = idx + 1;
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
