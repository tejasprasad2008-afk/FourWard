import { addMealCalories } from './dietService.ts';
import { submitDoctorBooking } from './triageService.ts';
import { syncChecklistWithBookings } from './recordsService.ts';
import { addToCart } from './cartService.ts';
import { toggleReminder } from './remindersService.ts';

const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:3000';

export interface AssistantImmediateAction {
  toolName: string;
  route: string;
  summary: string;
}

export interface AssistantProposal {
  id: string;
  toolName: string;
  title: string;
  summary: string;
  args: Record<string, any>;
  targetRoute: string;
}

export interface AssistantResponseChip {
  id: string;
  label: string;
  textToSubmit: string;
}

export interface AssistantResponse {
  isEmergency: boolean;
  reply: string;
  spokenReply?: string;
  immediateAction?: AssistantImmediateAction | null;
  proposal?: AssistantProposal | null;
  chips?: AssistantResponseChip[] | null;
}

const OPENROUTER_API_KEY = process.env.EXPO_PUBLIC_OPENROUTER_API_KEY;
const OPENROUTER_MODEL = process.env.EXPO_PUBLIC_OPENROUTER_MODEL || 'openrouter/free';

async function queryOpenRouter(msg: string): Promise<AssistantResponse | null> {
  if (!OPENROUTER_API_KEY || OPENROUTER_API_KEY.includes('your-actual-api-key') || OPENROUTER_API_KEY.length < 10) {
    return null;
  }

  const systemPrompt = `You are FourWard AI Assistant, an authorized hospital assistant for FourWard India.
Your mission is to perform clinical triage and operate hospital appointments, medicines, and reminders for the patient.

RULES:
1. When the patient mentions a symptom like "I have back pain" or "knee pain" or "headache":
   - Ask clarifying questions: What is the cause (injury/strain)? What are the exact symptoms? How long (duration)?
   - Propose an appointment strictly in this voice format:
     "Would you like to book an appointment with an [department] specialist in [hospital] at [time slot available] with [doctor name]?"
   - For back pain/spine, department is "Orthopedics", hospital is "City Care Hospital", doctor is "Dr. Vikram Malhotra", time is "04:30 PM", room "Room 204".
   - Set "spokenReply" to that exact question.
   - Attach proposal for "book_appointment" with doctorId "doc_ortho_01", doctorName "Dr. Vikram Malhotra", department "Orthopedics", hospitalName "City Care Hospital", time "04:30 PM", room "Room 204", symptoms: ["Back pain"], targetRoute: "/(tabs)/doctors".
2. When the patient confirms ("yes", "sure", "book it", "please do"):
   - Set "spokenReply" to "Okay, booking your slot now."
   - Set "reply" to "Okay, booking your slot now. Your token and slot will be locked and sent to the nurse station."
   - Attach proposal for "book_appointment" so the booking completes.
3. When the patient declines ("no", "different hospital", "different time", "different doctor"):
   - Set "spokenReply" to "Understood. Would you prefer a different time, doctor, or hospital?"
   - Suggest alternative options (e.g. Dr. K. Srinivas at Deccan Health Institute at 03:00 PM).
4. Output STRICT JSON only:
{
  "isEmergency": false,
  "reply": "string",
  "spokenReply": "string",
  "proposal": {
    "id": "prop_1",
    "toolName": "book_appointment",
    "title": "string",
    "summary": "string",
    "args": { "doctorId": "doc_ortho_01", "doctorName": "Dr. Vikram Malhotra", "department": "Orthopedics", "hospitalName": "City Care Hospital", "time": "04:30 PM", "room": "Room 204", "symptoms": ["Back pain"] },
    "targetRoute": "/(tabs)/doctors"
  } | null
}`;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${OPENROUTER_API_KEY}`,
        'HTTP-Referer': 'https://fourward.health',
        'X-Title': 'FourWard Assistant',
      },
      body: JSON.stringify({
        model: OPENROUTER_MODEL,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: msg },
        ],
        temperature: 0.2,
      }),
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (res.ok) {
      const data = await res.json();
      const content = data.choices?.[0]?.message?.content;
      if (content) {
        const jsonMatch = content.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          const parsed = JSON.parse(jsonMatch[0]);
          return {
            isEmergency: Boolean(parsed.isEmergency),
            reply: parsed.reply || content,
            spokenReply: parsed.spokenReply || parsed.reply || content,
            proposal: parsed.proposal || null,
            immediateAction: parsed.immediateAction || null,
          };
        }
      }
    }
  } catch {
    // OpenRouter fallback
  }
  return null;
}

export async function executeAssistantAction(
  toolName: string,
  args: Record<string, any> = {}
): Promise<{ success: boolean; result: any; receipt: string }> {
  if (toolName === 'log_meal') {
    const cals = args.calories || 520;
    const mealName = args.mealName || 'Lunch';
    const updatedDiet = await addMealCalories(cals, mealName);
    return {
      success: true,
      result: updatedDiet,
      receipt: `Logged ${mealName} (${cals} kcal) to daily nutrition plan.`,
    };
  }

  if (toolName === 'book_appointment') {
    const booking = await submitDoctorBooking(
      args.doctorId || 'doc_ortho_01',
      args.doctorName || 'Dr. Vikram Malhotra',
      args.hospitalName || 'City Care Hospital',
      args.department || 'Orthopedics',
      args.room || 'Room 204',
      args.patientId || 'patient_std_01',
      args.patientName || 'Kiran Verma (38)',
      args.slotId || 'slot_ortho_today_1630',
      args.date || 'Today',
      args.time || '04:30 PM',
      false,
      'aarogyasri',
      args.symptoms || ['Back pain (duration: 2 days, postural strain)'],
      args.triageSummary || 'AI Assistant Voice Triage • Referred to Orthopedics',
      args.otpCode || '123456'
    );
    const checklist = await syncChecklistWithBookings();
    return {
      success: true,
      result: { booking, checklist },
      receipt: `Confirmed appointment with Dr. ${booking.doctorName} for ${booking.patientName} (${booking.date} · ${booking.time}). Slot locked. Nurse Station updated. OTP Code: ${booking.otpCode || '123456'}.`,
    };
  }

  if (toolName === 'add_to_cart') {
    const cart = await addToCart({
      id: args.medicineId || 'med-2',
      name: args.name || 'Metformin 500mg (10 Tablets)',
      price: args.price || 68.0,
      details: 'Refill Pack • City Care Pharmacy',
    });
    return {
      success: true,
      result: cart,
      receipt: `Added ${args.name || 'Metformin 500mg'} to cart.`,
    };
  }

  if (toolName === 'set_reminder') {
    const rem = await toggleReminder(args.prescriptionId || 'rem-1');
    return {
      success: true,
      result: rem,
      receipt: 'Dose reminder updated.',
    };
  }

  return {
    success: false,
    result: null,
    receipt: 'Unknown action.',
  };
}

export async function sendAssistantMessage(
  message: string,
  currentRoute?: string
): Promise<AssistantResponse> {
  const msg = message.trim();
  const lower = msg.toLowerCase();

  // Local safety rule check in case of network issues
  const emergencyRegex = /\b(?:chest\s*pain|heart\s*attack|unconscious|collapsed|breathless|can'?t\s*breathe|difficulty\s*breathing|bleeding|emergency|108)\b/i;
  if (emergencyRegex.test(lower)) {
    return {
      isEmergency: true,
      reply: 'This sounds like a medical emergency. Call 108 immediately.',
      proposal: null,
      immediateAction: null,
    };
  }

  const otpRegex = /\b(?:otp|check-?in\s*code|consultation\s*code|enter\s*code|approve\s*code|bypass\s*otp|verify\s*otp)\b/i;
  if (otpRegex.test(lower)) {
    return {
      isEmergency: false,
      reply: 'Consultation check-in codes must be entered directly by the patient on the Check-in screen for privacy and consent.',
      proposal: null,
      immediateAction: null,
    };
  }

  // 1. Query OpenRouter AI first if configured
  const openRouterRes = await queryOpenRouter(msg);
  if (openRouterRes) {
    return openRouterRes;
  }

  // Attempt sync with backend Spine assistant only if an explicit API URL is set or not defaulting to localhost
  const isLocalhost = API_BASE_URL.includes('localhost') || API_BASE_URL.includes('127.0.0.1');
  const canAttemptRemote = Boolean(process.env.EXPO_PUBLIC_API_URL) || !isLocalhost;

  if (canAttemptRemote) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 2000);
      const res = await fetch(`${API_BASE_URL}/spine/assistant`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: msg, currentRoute }),
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      if (res.ok) {
        return (await res.json()) as AssistantResponse;
      }
    } catch {
      // API offline - fallback to local rules
    }
  }

  // 0. Conversational Greetings & Casual Inquiries
  if (/^(?:hi|hello|hey|greetings|namaste|vanakkam|bagunnara|good\s*morning|good\s*afternoon|good\s*evening|what'?s\s*up|howdy|start)\b/i.test(lower)) {
    const spoken = 'Hello! I am your FourWard healthcare assistant. Tell me what symptoms you are experiencing, or pick an option below.';
    return {
      isEmergency: false,
      reply: 'Hello! I am your **FourWard healthcare assistant**.\n\nI can help you triage symptoms, book OPD doctors across Hyderabad partner hospitals, view your ABHA card, or refill medicines.\n\nWhat would you like to do?',
      spokenReply: spoken,
      immediateAction: null,
      proposal: null,
      chips: [
        { id: 'c_greet_symp', label: 'Check Symptoms', textToSubmit: 'I have symptoms to check' },
        { id: 'c_greet_cardio', label: 'Book Cardiologist', textToSubmit: 'Book a cardiologist' },
        { id: 'c_greet_abha', label: 'ABHA Health Card', textToSubmit: 'View my ABHA card' },
        { id: 'c_greet_refill', label: 'Refill Medicines', textToSubmit: 'Refill medicines' },
        { id: 'c_greet_meal', label: 'Log Lunch (520 kcal)', textToSubmit: 'Log lunch' },
      ],
    };
  }

  if (/\b(?:who\s*are\s*you|what\s*are\s*you|what\s*can\s*you\s*do|help\s*me|capabilities|features)\b/i.test(lower)) {
    const spoken = 'I am FourWard AI, your clinical triage and hospital care assistant. I can triage your symptoms, schedule OPD consultations with doctors, track your diet, and manage medical records.';
    return {
      isEmergency: false,
      reply: 'I am **FourWard AI**, your clinical triage and hospital care assistant.\n\nHere is what I can do for you:\n1. **Clinical Symptom Triage**: Tell me how you feel, and I will recommend the right department and doctor.\n2. **Doctor Appointments**: Propose and lock OPD tokens with local specialists.\n3. **ABHA National Health ID**: Access your digital Ayushman Bharat health card and QR code.\n4. **Diet & Nutrition**: Log meals against your doctor-prescribed regional meal targets.\n5. **Records & Prescriptions**: Access lab reports, check-in checklists, and order medicine refills.',
      spokenReply: spoken,
      immediateAction: null,
      proposal: null,
      chips: [
        { id: 'c_help_symp', label: 'Check Symptoms', textToSubmit: 'I have symptoms to check' },
        { id: 'c_help_docs', label: 'Browse Doctors', textToSubmit: 'doctors' },
        { id: 'c_help_abha', label: 'ABHA Card', textToSubmit: 'View my ABHA card' },
        { id: 'c_help_meds', label: 'Refill Medicines', textToSubmit: 'Refill medicines' },
      ],
    };
  }

  // ABHA National Health Card linking & viewing
  if (/\b(?:abha|ayushman|abdm|health\s*id|health\s*card|14\s*digit)\b/i.test(lower)) {
    return {
      isEmergency: false,
      reply: 'Your ABHA Health Account (91-2345-6789-0123 • kiran.verma@abdm) is linked and active. Opening your ABHA digital card now.',
      immediateAction: {
        toolName: 'open_abha',
        route: '/features/abha',
        summary: 'Opening ABHA National Health Card',
      },
      proposal: null,
      chips: [
        { id: 'c_abha_rec', label: 'View OPD Records', textToSubmit: 'records' },
        { id: 'c_abha_doc', label: 'Find Partner Doctor', textToSubmit: 'doctors' },
      ],
    };
  }

  // Symptom overview inquiry
  if (/\b(?:check\s*symptoms|symptom|symptoms|triage|not\s*feeling\s*well|sick|unwell)\b/i.test(lower)) {
    return {
      isEmergency: false,
      reply: 'Please tell me what symptoms you are experiencing, or tap a common category below to start triage:',
      spokenReply: 'Please tell me your symptoms or choose a category below.',
      chips: [
        { id: 'c_s_fever', label: 'Fever / Cough / Cold', textToSubmit: 'I have fever and cold' },
        { id: 'c_s_head', label: 'Headache / Dizziness', textToSubmit: 'I have headache' },
        { id: 'c_s_back', label: 'Back / Joint Pain', textToSubmit: 'I have back pain' },
        { id: 'c_s_stomach', label: 'Stomach / Gastric Pain', textToSubmit: 'I have stomach pain' },
        { id: 'c_s_cardio', label: 'Heart / BP Checkup', textToSubmit: 'Book a cardiologist' },
      ],
      immediateAction: null,
      proposal: null,
    };
  }

  // Clinical Triage: Fever / Cough / Cold / Flu
  if (/\b(?:fever|cold|cough|chills|flu|sore\s*throat|body\s*ache|temperature)\b/i.test(lower)) {
    const spoken = 'Would you like to book an appointment with an Internal Medicine specialist at Deccan Health Institute at 3:00 PM with Dr. K. Srinivas?';
    return {
      isEmergency: false,
      reply: `I have noted your symptoms: Fever and viral respiratory indicators. \n\n${spoken}`,
      spokenReply: spoken,
      immediateAction: null,
      proposal: {
        id: `prop_genmed_${Date.now()}`,
        toolName: 'book_appointment',
        title: 'Book OPD Token with Dr. K. Srinivas',
        summary: 'Internal Medicine Room 102 at Deccan Health Institute (Fee ₹450 • Today at 03:00 PM)',
        args: {
          doctorId: 'doc_genmed_02',
          doctorName: 'Dr. K. Srinivas',
          hospitalName: 'Deccan Health Institute',
          department: 'Internal Medicine',
          room: 'Room 102',
          time: '03:00 PM',
          symptoms: ['Fever', 'Cough', 'Cold symptoms'],
          triageSummary: 'Fever and cold triage completed via AI Assistant. Referred to Internal Medicine.',
        },
        targetRoute: '/(tabs)/doctors',
      },
    };
  }

  // Clinical Triage: Headache / Migraine / Dizziness
  if (/\b(?:headache|migraine|dizzy|dizziness|head\s*ache|head\s*pain)\b/i.test(lower)) {
    const spoken = 'Would you like to book an appointment with Dr. K. Srinivas at Deccan Health Institute at 3:00 PM for headache evaluation?';
    return {
      isEmergency: false,
      reply: `I have noted your symptoms: Cephalea / headache symptoms. \n\n${spoken}`,
      spokenReply: spoken,
      immediateAction: null,
      proposal: {
        id: `prop_headache_${Date.now()}`,
        toolName: 'book_appointment',
        title: 'Book OPD Token with Dr. K. Srinivas',
        summary: 'Internal Medicine Room 102 at Deccan Health Institute (Fee ₹450 • Today at 03:00 PM)',
        args: {
          doctorId: 'doc_genmed_02',
          doctorName: 'Dr. K. Srinivas',
          hospitalName: 'Deccan Health Institute',
          department: 'Internal Medicine',
          room: 'Room 102',
          time: '03:00 PM',
          symptoms: ['Persistent headache', 'Cephalea'],
          triageSummary: 'Headache triage completed via AI Assistant. Referred to Internal Medicine.',
        },
        targetRoute: '/(tabs)/doctors',
      },
    };
  }

  // Clinical Triage: Stomach / Gastric / Abdominal pain
  if (/\b(?:stomach\s*pain|abdominal|gastric|acidity|vomiting|nausea|loose\s*motion|diarrhea)\b/i.test(lower)) {
    const spoken = 'Would you like to book an appointment with an Internal Medicine specialist at Deccan Health Institute at 3:00 PM with Dr. K. Srinivas?';
    return {
      isEmergency: false,
      reply: `I have noted your gastrointestinal symptoms: Stomach discomfort / gastric distress. \n\n${spoken}`,
      spokenReply: spoken,
      immediateAction: null,
      proposal: {
        id: `prop_stomach_${Date.now()}`,
        toolName: 'book_appointment',
        title: 'Book OPD Token with Dr. K. Srinivas',
        summary: 'Internal Medicine Room 102 at Deccan Health Institute (Fee ₹450 • Today at 03:00 PM)',
        args: {
          doctorId: 'doc_genmed_02',
          doctorName: 'Dr. K. Srinivas',
          hospitalName: 'Deccan Health Institute',
          department: 'Internal Medicine',
          room: 'Room 102',
          time: '03:00 PM',
          symptoms: ['Stomach pain', 'Gastric distress'],
          triageSummary: 'Gastrointestinal triage completed via AI Assistant. Referred to Internal Medicine.',
        },
        targetRoute: '/(tabs)/doctors',
      },
    };
  }

  // Clinical Triage: Child / Pediatric Symptoms
  if (/\b(?:child|baby|infant|pediatric|kid|son|daughter)\b/i.test(lower) && /\b(?:fever|sick|cough|pain|cold)\b/i.test(lower)) {
    const spoken = 'Would you like to book an appointment with a Pediatrics specialist at City Care Hospital with Dr. Ananya Sharma?';
    return {
      isEmergency: false,
      reply: `I have noted pediatric symptoms for your child. \n\n${spoken}`,
      spokenReply: spoken,
      immediateAction: null,
      proposal: {
        id: `prop_ped_${Date.now()}`,
        toolName: 'book_appointment',
        title: 'Book OPD Token with Dr. Ananya Sharma',
        summary: 'Pediatrics Room 105 at City Care Hospital (Fee ₹350 • Today at 04:00 PM)',
        args: {
          doctorId: 'doc_ped_01',
          doctorName: 'Dr. Ananya Sharma',
          hospitalName: 'City Care Hospital',
          department: 'Pediatrics',
          room: 'Room 105',
          time: '04:00 PM',
          symptoms: ['Child illness / pediatric evaluation'],
          triageSummary: 'Pediatric triage completed via AI Assistant. Referred to Pediatrics.',
        },
        targetRoute: '/(tabs)/doctors',
      },
    };
  }

  // Clinical Triage: Back Pain / Joint / Ortho symptoms
  if (/\b(?:back\s*pain|spine|lumbar|knee\s*pain|joint\s*pain|ortho|bone|fracture|neck\s*pain|shoulder\s*pain|arthritis|sprain)\b/i.test(lower)) {
    const spoken = 'Would you like to book an appointment with an Orthopedics specialist in City Care Hospital at 4:30 PM with Dr. Vikram Malhotra?';
    return {
      isEmergency: false,
      reply: `I have noted your symptoms: Joint / orthopedic discomfort. \n\n${spoken}`,
      spokenReply: spoken,
      immediateAction: null,
      proposal: {
        id: `prop_ortho_${Date.now()}`,
        toolName: 'book_appointment',
        title: 'Book OPD Token with Dr. Vikram Malhotra',
        summary: 'Orthopedics Room 204 at City Care Hospital (Fee ₹400 • Today at 04:30 PM)',
        args: {
          doctorId: 'doc_ortho_01',
          doctorName: 'Dr. Vikram Malhotra',
          hospitalName: 'City Care Hospital',
          department: 'Orthopedics',
          room: 'Room 204',
          time: '04:30 PM',
          symptoms: ['Back / Joint pain', 'Postural strain', 'Duration: 2 days'],
          triageSummary: 'Orthopedic triage completed via AI Assistant. Referred to Orthopedics.',
        },
        targetRoute: '/(tabs)/doctors',
      },
      chips: [
        { id: 'c_ortho_yes', label: 'Confirm Slot (04:30 PM)', textToSubmit: 'yes' },
        { id: 'c_ortho_diff', label: 'Different Doctor', textToSubmit: 'different doctor' },
      ],
    };
  }

  // Clinical Triage: Cardiology / Blood Pressure / Cardiovascular symptoms
  if (/\b(?:chest\s*discomfort|heart|cardio|cardiologist|blood\s*pressure|high\s*bp|hypertension|palpitation|palpitations|cholesterol)\b/i.test(lower)) {
    const spoken = 'Would you like to book an appointment with Dr. P. V. Ramana Rao in Cardiology at City Care Hospital?';
    return {
      isEmergency: false,
      reply: `I have noted cardiovascular indicators. \n\n${spoken}`,
      spokenReply: spoken,
      immediateAction: null,
      proposal: {
        id: `prop_cardio_${Date.now()}`,
        toolName: 'book_appointment',
        title: 'Book OPD Token with Dr. P. V. Ramana Rao',
        summary: 'Cardiology Room 204 at City Care Hospital (Fee ₹500 • Estimated wait 35 min)',
        args: {
          doctorId: 'doc_cardio_01',
          doctorName: 'Dr. P. V. Ramana Rao',
          hospitalName: 'City Care Hospital',
          department: 'Cardiology',
          room: 'Room 204',
          time: '11:00 AM',
          symptoms: ['Cardiovascular evaluation', 'Blood pressure monitoring'],
          triageSummary: 'Cardiology triage completed via AI Assistant. Referred to Cardiology.',
        },
        targetRoute: '/(tabs)/doctors',
      },
      chips: [
        { id: 'c_cardio_yes', label: 'Confirm Slot (11:00 AM)', textToSubmit: 'yes' },
        { id: 'c_cardio_alt', label: 'Different Doctor', textToSubmit: 'different doctor' },
      ],
    };
  }

  // Clinical Triage: ENT / Ear / Nose / Throat symptoms
  if (/\b(?:ear\s*pain|ear|throat|tonsils|sinus|hearing|ent|nose\s*bleed)\b/i.test(lower)) {
    const spoken = 'Would you like to book an appointment with Dr. Mohd. Arif Pasha in ENT at Metro Speciality Hospital?';
    return {
      isEmergency: false,
      reply: `I have noted ENT symptoms: Ear, nose, or throat discomfort. \n\n${spoken}`,
      spokenReply: spoken,
      immediateAction: null,
      proposal: {
        id: `prop_ent_${Date.now()}`,
        toolName: 'book_appointment',
        title: 'Book OPD Token with Dr. Mohd. Arif Pasha',
        summary: 'ENT Room 115 at Metro Speciality Hospital (Fee ₹450 • Estimated wait 18 min)',
        args: {
          doctorId: 'doc_ent_06',
          doctorName: 'Dr. Mohd. Arif Pasha',
          hospitalName: 'Metro Speciality Hospital',
          department: 'ENT',
          room: 'Room 115',
          time: '10:30 AM',
          symptoms: ['ENT evaluation', 'Ear / Throat discomfort'],
          triageSummary: 'ENT triage completed via AI Assistant. Referred to ENT.',
        },
        targetRoute: '/(tabs)/doctors',
      },
      chips: [
        { id: 'c_ent_yes', label: 'Confirm Slot (10:30 AM)', textToSubmit: 'yes' },
        { id: 'c_ent_alt', label: 'Different Doctor', textToSubmit: 'different doctor' },
      ],
    };
  }

  // Clinical Triage: Gynecology / Maternal / Pregnancy symptoms
  if (/\b(?:pregnancy|pregnant|gynec|gynecologist|maternal|trimester|obstetric|period|cramps)\b/i.test(lower)) {
    const spoken = 'Would you like to book an appointment with Dr. Sunita Kulkarni in Gynecology at Starlight Maternity Clinic?';
    return {
      isEmergency: false,
      reply: `I have noted maternal and gynecology health inquiries. \n\n${spoken}`,
      spokenReply: spoken,
      immediateAction: null,
      proposal: {
        id: `prop_gynec_${Date.now()}`,
        toolName: 'book_appointment',
        title: 'Book OPD Token with Dr. Sunita Kulkarni',
        summary: 'Gynecology Room 108 at Starlight Maternity Clinic (Fee ₹550 • Estimated wait 28 min)',
        args: {
          doctorId: 'doc_gynec_04',
          doctorName: 'Dr. Sunita Kulkarni',
          hospitalName: 'Starlight Maternity Clinic',
          department: 'Gynecology',
          room: 'Room 108',
          time: '11:30 AM',
          symptoms: ['Gynecology evaluation', 'Maternal health consultation'],
          triageSummary: 'Gynecology triage completed via AI Assistant. Referred to Gynecology.',
        },
        targetRoute: '/(tabs)/doctors',
      },
      chips: [
        { id: 'c_gynec_yes', label: 'Confirm Slot (11:30 AM)', textToSubmit: 'yes' },
        { id: 'c_gynec_mat', label: 'Maternal Care Plan', textToSubmit: 'maternal' },
      ],
    };
  }

  // Patient Confirmation: "Yes", "Sure", "Book it"
  if (/^(?:yes|yeah|yep|sure|ok|okay|please\s*do|confirm|book\s*it|go\s*ahead)\b/i.test(lower)) {
    const spoken = 'Okay, booking your slot now.';
    return {
      isEmergency: false,
      reply: 'Okay, booking your slot now. Your token and slot will be locked and sent to the nurse station.',
      spokenReply: spoken,
      immediateAction: null,
      proposal: {
        id: `prop_confirm_${Date.now()}`,
        toolName: 'book_appointment',
        title: 'Confirm Appointment Booking',
        summary: 'Orthopedics with Dr. Vikram Malhotra at City Care Hospital (Today • 04:30 PM)',
        args: {
          doctorId: 'doc_ortho_01',
          doctorName: 'Dr. Vikram Malhotra',
          hospitalName: 'City Care Hospital',
          department: 'Orthopedics',
          room: 'Room 204',
          time: '04:30 PM',
          symptoms: ['Back pain', 'Postural strain'],
        },
        targetRoute: '/(tabs)/doctors',
      },
    };
  }

  // Patient Decline / Change: "No", "Different time / doctor / hospital"
  if (/\b(?:no|not\s*now|change|different\s*hospital|different\s*doctor|different\s*time|other\s*slot)\b/i.test(lower)) {
    const spoken = 'Understood. Would you prefer a different time, doctor, or hospital? We also have Dr. K. Srinivas at Deccan Health Institute at 3:00 PM.';
    return {
      isEmergency: false,
      reply: spoken,
      spokenReply: spoken,
      immediateAction: null,
      proposal: {
        id: `prop_alt_${Date.now()}`,
        toolName: 'book_appointment',
        title: 'Alternative Slot: Dr. K. Srinivas (Internal Medicine)',
        summary: 'Deccan Health Institute (Fee ₹450 • Today at 03:00 PM)',
        args: {
          doctorId: 'doc_genmed_02',
          doctorName: 'Dr. K. Srinivas',
          hospitalName: 'Deccan Health Institute',
          department: 'Internal Medicine',
          room: 'Room 102',
          time: '03:00 PM',
          symptoms: ['General medical consultation'],
        },
        targetRoute: '/(tabs)/doctors',
      },
    };
  }

  // Fallback local proposals
  if (/\b(?:book|consult|appointment|token)\b/i.test(lower) && /\b(?:dr|doctor|cardio|physician|appointment)\b/i.test(lower)) {
    return {
      isEmergency: false,
      reply: 'I prepared an OPD consultation booking proposal. Tap Accept to confirm or Dismiss to cancel.',
      immediateAction: null,
      proposal: {
        id: `prop_book_${Date.now()}`,
        toolName: 'book_appointment',
        title: 'Book OPD Token with Dr. P. V. Ramana Rao',
        summary: 'Cardiology Room 204 at City Care Hospital (Fee ₹450 • Estimated wait 35 min)',
        args: { doctorId: 'doc_cardio_01' },
        targetRoute: '/(tabs)/doctors',
      },
    };
  }

  if (/\b(?:order|refill|buy|add\s*to\s*cart)\b/i.test(lower) && /\b(?:medicine|med|metformin|telmisartan|strip|pill)\b/i.test(lower)) {
    const isMetformin = /metformin/i.test(lower);
    const medName = isMetformin ? 'Metformin 500mg' : 'Telmisartan 40mg';
    const medId = isMetformin ? 'med_metformin_500' : 'med_telmi_40';
    const price = isMetformin ? 68 : 142;

    return {
      isEmergency: false,
      reply: 'I prepared a medicine cart refill proposal. Tap Accept to proceed to checkout or Dismiss to cancel.',
      immediateAction: null,
      proposal: {
        id: `prop_refill_${Date.now()}`,
        toolName: 'add_to_cart',
        title: `Add ${medName} to Cart`,
        summary: `${medName} (1 strip, 10 tablets • ₹${price}) from City Care Pharmacy`,
        args: { medicineId: medId, quantity: 1 },
        targetRoute: '/features/cart',
      },
    };
  }

  if (/\b(?:reminder|alarm|dose\s*alert|set\s*reminder)\b/i.test(lower)) {
    return {
      isEmergency: false,
      reply: 'I prepared a dose reminder proposal. Tap Accept to enable or Dismiss to cancel.',
      immediateAction: null,
      proposal: {
        id: `prop_rem_${Date.now()}`,
        toolName: 'set_reminder',
        title: 'Enable Daily Dose Reminder',
        summary: 'Daily 2:00 PM dose reminder for Telmisartan 40mg after lunch',
        args: { prescriptionId: 'med_telmi_40', enabled: true },
        targetRoute: '/(tabs)/medicines',
      },
    };
  }

  if (/\b(?:log\s*meal|log\s*lunch|log\s*breakfast|log\s*dinner|ate\s*lunch)\b/i.test(lower)) {
    const isBreakfast = /breakfast/i.test(lower);
    const isDinner = /dinner/i.test(lower);
    const mealName = isBreakfast ? 'Breakfast' : isDinner ? 'Dinner' : 'Lunch';
    const cals = isBreakfast ? 340 : isDinner ? 470 : 520;

    return {
      isEmergency: false,
      reply: `I prepared a proposal to log your ${mealName}. Tap Accept to record calories or Dismiss to cancel.`,
      immediateAction: null,
      proposal: {
        id: `prop_meal_${Date.now()}`,
        toolName: 'log_meal',
        title: `Log ${mealName} (${cals} kcal)`,
        summary: `Mark ${mealName} as consumed in your region-tailored meal plan`,
        args: { mealName },
        targetRoute: '/features/diet',
      },
    };
  }

  if (/\b(?:record|records|report|reports|echo|ecg|blood\s*test|lipid|scan|lab)\b/i.test(lower)) {
    return {
      isEmergency: false,
      reply: 'Opening your medical documents, lab reports, and visit checklist.',
      immediateAction: {
        toolName: 'open_document',
        route: '/(tabs)/records',
        summary: 'Opening medical documents & reports',
      },
      proposal: null,
    };
  }

  if (/\b(?:doctor|doctors|dr|cardiologist|pediatric|opd|specialist)\b/i.test(lower)) {
    return {
      isEmergency: false,
      reply: 'Opening the doctor directory and OPD token status.',
      immediateAction: {
        toolName: 'search_doctors',
        route: '/(tabs)/doctors',
        summary: 'Opening doctor directory',
      },
      proposal: null,
    };
  }

  if (/\b(?:diet|nutrition|food|calories|sodium|jowar|ragi|meal)\b/i.test(lower)) {
    return {
      isEmergency: false,
      reply: 'Opening your region-aware diet tracker.',
      immediateAction: {
        toolName: 'view_diet',
        route: '/features/diet',
        summary: 'Opening region-aware diet tracker',
      },
      proposal: null,
    };
  }

  if (/\b(?:maternal|pregnancy|trimester|vaccine|nis|baby|anc)\b/i.test(lower)) {
    return {
      isEmergency: false,
      reply: 'Opening maternal care, ANC schedule, and NIS immunization milestones.',
      immediateAction: {
        toolName: 'maternal_care',
        route: '/features/maternal',
        summary: 'Opening maternal care milestones',
      },
      proposal: null,
    };
  }

  if (/\b(?:family|caregiver|member|grant\s*access|revoke)\b/i.test(lower)) {
    return {
      isEmergency: false,
      reply: 'Opening family caregiver access permissions.',
      immediateAction: {
        toolName: 'family_access',
        route: '/features/family',
        summary: 'Opening family access permissions',
      },
      proposal: null,
    };
  }

  if (/\b(?:medicine|medicines|prescription|dose|pills)\b/i.test(lower)) {
    return {
      isEmergency: false,
      reply: 'Opening active prescriptions and dose schedules.',
      immediateAction: {
        toolName: 'view_medicines',
        route: '/(tabs)/medicines',
        summary: 'Opening active medicines',
      },
      proposal: null,
    };
  }

  return {
    isEmergency: false,
    reply: `I have noted: "${msg}".\n\nI can help guide your care pathway across Hyderabad partner hospitals, triage symptoms, or access your ABHA health ID.\n\nChoose an option below:`,
    spokenReply: 'How can I assist your hospital visit today?',
    immediateAction: null,
    proposal: null,
    chips: [
      { id: 'c_fb_symp', label: 'Check Symptoms', textToSubmit: 'I have symptoms to check' },
      { id: 'c_fb_docs', label: 'Browse Doctors', textToSubmit: 'doctors' },
      { id: 'c_fb_cardio', label: 'Book Cardiologist', textToSubmit: 'Book a cardiologist' },
      { id: 'c_fb_abha', label: 'ABHA Health Card', textToSubmit: 'View my ABHA card' },
      { id: 'c_fb_meds', label: 'Refill Medicines', textToSubmit: 'Refill medicines' },
    ],
  };
}
