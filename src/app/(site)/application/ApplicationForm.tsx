// Multi-step debt review registration form — 7 steps:
// Personal → Employment & Income → Expenses → Debt → Documents → Declaration → Review & Submit.
"use client";

import { useState, type FormEvent, type ChangeEvent } from "react";
import {
  Button,
  Input,
  Select,
  Checkbox,
  RadioGroup,
  Alert,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardActions,
} from "@/components/ui";
import { COMPLIANCE_DISCLAIMER } from "@/lib/site-config";

// Helper to filter out false values from error objects
const errorOrUndefined = (value: string | false | undefined): string | undefined => {
  return value === false ? undefined : value;
};

// Helper to extract input value with proper typing
const valueOfInput = (e: ChangeEvent<HTMLInputElement>): string => e.target.value as string;
const valueOfSelect = (e: ChangeEvent<HTMLSelectElement>): string => e.target.value as string;

// ---------- Types ----------

type EmpStatus = "employed" | "self_employed" | "unemployed" | "pension" | "";
type Gender = "male" | "female" | "other" | "";

interface PersonalInfo {
  firstName: string;
  surname: string;
  idNumber: string;
  email: string;
  dateOfBirth: string;
  gender: Gender;
  phoneNumber: string;
  residentialAddress: string;
  province: string;
  employmentStatus: string;
}

interface EmploymentInfo {
  employmentStatus: EmpStatus;
  employerName: string;
  occupation: string;
  grossIncome: string;
  netIncome: string;
  additionalIncome: string;
  incomeFrequency: string;
}

interface ExpenseInfo {
  rentOrBond: string;
  electricityWater: string;
  groceries: string;
  transport: string;
  schoolFeesChildcare: string;
  medicalExpenses: string;
  insurance: string;
  otherExpenses: string;
  otherExpensesDescription: string;
}

interface DebtInfo {
  noOfActiveCreditAccounts: string;
  personalLoans: boolean;
  creditCards: boolean;
  retailAccounts: boolean;
  vehicleFinance: boolean;
  homeLoans: boolean;
  overdrafts: boolean;
  microloans: boolean;
  otherCreditAgreements: boolean;
  otherCreditAccountNames: string;
  strugglingToRepay: boolean;
  missedPayments: boolean;
  collectionNotices: boolean;
  legalNotices: boolean;
  underDebtReview: boolean;
  otherCreditAccountBalances: string;
  otherCreditAccountInstalments: string;
}

interface ConsentInfo {
  accurateInfo: boolean;
  consentToProcess: boolean;
  privacyPolicyAccepted: boolean;
  termsAccepted: boolean;
  permissionToContact: boolean;
}

interface ApplicationData {
  personalInfo: PersonalInfo;
  employmentInfo: EmploymentInfo;
  expensesInfo: ExpenseInfo;
  debtInfo: DebtInfo;
  consent: ConsentInfo;
}

type Step = 0 | 1 | 2 | 3 | 4 | 5 | 6;

const STEP_LABELS = ["Personal", "Employment", "Expenses", "Debt", "Documents", "Declaration", "Review"];
const STEP_ICONS = [
  "M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z",
  "M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8v8m0-8c-1.11 0-2.08-.402-2.599-1M12 8c1.657 0 3 .895 3 2s-1.343 2-3 2m0-8c-1.657 0-3 .895-3 2s1.343 2 3 2m0-8c1.11 0 2.08.402 2.599 1",
  "M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-10a1 1 0 011-1h3a1 1 0 011 1v10a1 1 0 01-1 1h-3a1 1 0 01-1-1z",
  "M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z",
  "M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z",
  "M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z",
  "M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4",
];

// ---------- Initial data ----------

const EMPTY_PERSONAL: PersonalInfo = {
  firstName: "", surname: "", idNumber: "", email: "", dateOfBirth: "",
  gender: "", phoneNumber: "", residentialAddress: "", province: "", employmentStatus: "",
};
const EMPTY_EMPLOYMENT: EmploymentInfo = {
  employmentStatus: "", employerName: "", occupation: "", grossIncome: "",
  netIncome: "", additionalIncome: "", incomeFrequency: "monthly",
};
const EMPTY_EXPENSES: ExpenseInfo = {
  rentOrBond: "", electricityWater: "", groceries: "", transport: "", schoolFeesChildcare: "",
  medicalExpenses: "", insurance: "", otherExpenses: "", otherExpensesDescription: "",
};
const EMPTY_DEBT: DebtInfo = {
  noOfActiveCreditAccounts: "", personalLoans: false, creditCards: false, retailAccounts: false,
  vehicleFinance: false, homeLoans: false, overdrafts: false, microloans: false,
  otherCreditAgreements: false, otherCreditAccountNames: "", strugglingToRepay: false,
  missedPayments: false, collectionNotices: false, legalNotices: false, underDebtReview: false,
  otherCreditAccountBalances: "", otherCreditAccountInstalments: "",
};
const EMPTY_CONSENT: ConsentInfo = {
  accurateInfo: false, consentToProcess: false, privacyPolicyAccepted: false,
  termsAccepted: false, permissionToContact: false,
};

const EMPTY_DATA: ApplicationData = {
  personalInfo: EMPTY_PERSONAL,
  employmentInfo: EMPTY_EMPLOYMENT,
  expensesInfo: EMPTY_EXPENSES,
  debtInfo: EMPTY_DEBT,
  consent: EMPTY_CONSENT,
};

// ---------- Helpers ----------

const maskId = (id: string): string => {
  if (id.length <= 4) return "·".repeat(id.length);
  if (id.length <= 8) return "·".repeat(4) + id.slice(8);
  return "·".repeat(4) + "·".repeat(4) + "-" + id.slice(11);
};

const mapError = (src: Record<string, string>, dst: Record<string, string>) => {
  Object.keys(src).forEach((k) => { if (src[k]) dst[k] = src[k]; });
};

// ---------- Step components ----------

interface PersonalStepProps {
  data: PersonalInfo;
  errors: Record<string, string>;
  touched: Record<string, boolean>;
  onChange: (field: keyof PersonalInfo, value: string) => void;
  onTouch: (field: keyof PersonalInfo) => void;
}

function PersonalStep({ data, errors, touched, onChange, onTouch }: PersonalStepProps) {
  return (
    <div className="space-y-6">
      <div>
        <h3 className="font-heading font-bold text-2xl text-primary mb-1">Personal information</h3>
        <p className="text-sm text-text-secondary">Tell us about yourself so we can assess your situation accurately.</p>
      </div>
      <div className="grid sm:grid-cols-2 gap-5">
        <div className="sm:col-span-2">
          <label className="block text-sm font-medium text-text-secondary mb-1.5">First name</label>
          <Input id="firstName" value={data.firstName} onChange={(e) => onChange("firstName", valueOfInput(e))} placeholder="Thandi" error={errorOrUndefined((touched.firstName && errors.firstName) ?? undefined)} />
        </div>
        <div className="sm:col-span-2">
          <label className="block text-sm font-medium text-text-secondary mb-1.5">Surname</label>
          <Input id="surname" value={data.surname} onChange={(e) => onChange("surname", valueOfInput(e))} placeholder="Mokoena" error={errorOrUndefined((touched.surname && errors.surname) ?? undefined)} />
        </div>
        <div className="sm:col-span-2">
          <label className="block text-sm font-medium text-text-secondary mb-1.5">ID number (masked)</label>
          <Input id="idNumber" value={maskId(data.idNumber)} inputMode="numeric" maxLength={13} readOnly error={errorOrUndefined((touched.idNumber && errors.idNumber) ?? undefined)} hint="Required for identity verification. Stored securely once live." />
        </div>
        <div className="sm:col-span-2">
          <label className="block text-sm font-medium text-text-secondary mb-1.5">Date of birth</label>
          <Input id="dateOfBirth" type="date" value={data.dateOfBirth} onChange={(e) => onChange("dateOfBirth", valueOfInput(e))} />
        </div>
        <div className="sm:col-span-2">
          <label className="block text-sm font-medium text-text-secondary mb-1.5">Gender (optional)</label>
          <Select id="gender" value={data.gender} onChange={(e) => onChange("gender", valueOfSelect(e))} options={[
            { value: "", label: "Prefer not to say" },
            { value: "male", label: "Male" },
            { value: "female", label: "Female" },
            { value: "other", label: "Other" },
          ]} />
        </div>
        <div className="sm:col-span-2">
          <label className="block text-sm font-medium text-text-secondary mb-1.5">Email address</label>
          <Input id="email" type="email" value={data.email} onChange={(e) => onChange("email", valueOfInput(e))} placeholder="you@example.com" error={errorOrUndefined((touched.email && errors.email) ?? undefined)} hint="We will use this to contact you about your application." />
        </div>
        <div className="sm:col-span-2">
          <label className="block text-sm font-medium text-text-secondary mb-1.5">Mobile phone number</label>
          <Input id="phoneNumber" type="tel" value={data.phoneNumber} onChange={(e) => onChange("phoneNumber", valueOfInput(e))} placeholder="082 123 4567" error={errorOrUndefined((touched.phoneNumber && errors.phoneNumber) ?? undefined)} hint="We will use this to contact you about your application." />
        </div>
        <div className="sm:col-span-2">
          <label className="block text-sm font-medium text-text-secondary mb-1.5">Residential address</label>
          <Input id="residentialAddress" value={data.residentialAddress} onChange={(e) => onChange("residentialAddress", valueOfInput(e))} placeholder="Street, suburb, postal code" error={errorOrUndefined((touched.residentialAddress && errors.residentialAddress) ?? undefined)} />
        </div>
        <div className="sm:col-span-2">
          <label className="block text-sm font-medium text-text-secondary mb-1.5">Province</label>
          <Select id="province" value={data.province} onChange={(e) => onChange("province", valueOfSelect(e))} options={[
            { value: "", label: "Select" },
            { value: "Western Cape", label: "Western Cape" },
            { value: "Eastern Cape", label: "Eastern Cape" },
            { value: "Northern Cape", label: "Northern Cape" },
            { value: "Free State", label: "Free State" },
            { value: "KwaZulu-Natal", label: "KwaZulu-Natal" },
            { value: "North West", label: "North West" },
            { value: "Gauteng", label: "Gauteng" },
            { value: "Mpumalanga", label: "Mpumalanga" },
            { value: "Limpopo", label: "Limpopo" },
            { value: "Unknown", label: "Not sure / prefer not to say" },
          ]} error={errorOrUndefined((touched.province && errors.province) ?? undefined)} />
        </div>
        <div className="sm:col-span-2">
          <label className="block text-sm font-medium text-text-secondary mb-1.5">Employment status</label>
          <Select id="employmentStatus" value={data.employmentStatus} onChange={(e) => onChange("employmentStatus", valueOfSelect(e))} options={[
            { value: "", label: "Select" },
            { value: "employed", label: "Employed (working for someone else)" },
            { value: "self_employed", label: "Self-employed" },
            { value: "unemployed", label: "Unemployed (no formal employment)" },
            { value: "pension", label: "Receive a pension" },
          ]} error={errorOrUndefined((touched.employmentStatus && errors.employmentStatus) ?? undefined)} />
        </div>
      </div>
    </div>
  );
}

interface EmploymentStepProps {
  data: EmploymentInfo;
  errors: Record<string, string>;
  touched: Record<string, boolean>;
  onChange: (field: keyof EmploymentInfo, value: string) => void;
  onStatusChange: (value: EmpStatus) => void;
}

function EmploymentStep({ data, errors, touched, onChange, onStatusChange }: EmploymentStepProps) {
  const setField = (field: keyof EmploymentInfo, value: string) => onChange(field, value);
  return (
    <div className="space-y-6">
      <div>
        <h3 className="font-heading font-bold text-2xl text-primary mb-1">Employment and income</h3>
        <p className="text-sm text-text-secondary">Tell us how you earn your income. If you are unemployed, skip the income fields.</p>
      </div>
      <div className="rounded-xl border border-divider bg-primary-50/40 p-4">
        <p className="text-sm font-semibold text-text mb-3">Employment status</p>
        <div className="grid sm:grid-cols-2 gap-3">
          {[
            { value: "employed" as EmpStatus, label: "Employed (working for someone else)", hint: "You receive a salary or wages" },
            { value: "self_employed" as EmpStatus, label: "Self-employed", hint: "You run your own business or are a contractor" },
            { value: "unemployed" as EmpStatus, label: "Unemployed", hint: "You do not currently have any formal employment" },
            { value: "pension" as EmpStatus, label: "Receive a pension", hint: "You receive a state or private pension" },
          ].map((opt) => (
            <label key={opt.value} className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 transition-all ${data.employmentStatus === opt.value ? "border-royal bg-royal-50" : "border-divider hover:border-royal/40"}`}>
              <input type="radio" name="empStatus" checked={data.employmentStatus === opt.value} onChange={() => onStatusChange(opt.value)} className="sr-only" />
              <span className={`w-4 h-4 rounded border flex items-center justify-center transition-all shrink-0 ${data.employmentStatus === opt.value ? "border-royal bg-royal/10" : "border-divider"}`}>
                {data.employmentStatus === opt.value && <svg className="w-3 h-3 text-white" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={3}><path strokeLinecap="round" strokeLinejoin="round" d="M4 10l4 4 8-8" /></svg>}
              </span>
              <span className="text-sm font-medium text-text">{opt.label}</span>
            </label>
          ))}
        </div>
      </div>
      {data.employmentStatus === "employed" && (
        <div className="mt-4 rounded-xl border border-divider bg-primary-50/40 p-4">
          <p className="text-sm font-semibold text-text mb-3">If employed</p>
          <div className="grid sm:grid-cols-2 gap-5">
            <div>
              <label className="block text-sm font-medium text-text-secondary mb-1.5">Employer name</label>
              <Input id="employerName" value={data.employerName} onChange={(e) => onChange("employerName", valueOfInput(e))} placeholder="Company name" />
            </div>
            <div>
              <label className="block text-sm font-medium text-text-secondary mb-1.5">Occupation / job title</label>
              <Input id="occupation" value={data.occupation} onChange={(e) => onChange("occupation", valueOfInput(e))} placeholder="Job title" />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-text-secondary mb-1.5">Monthly gross income (before tax)</label>
              <Input id="grossIncome" type="number" value={data.grossIncome} onChange={(e) => onChange("grossIncome", valueOfInput(e))} placeholder="e.g. 12000" hint="Enter your gross monthly income in ZAR" />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-text-secondary mb-1.5">Monthly net income (after tax)</label>
              <Input id="netIncome" type="number" value={data.netIncome} onChange={(e) => onChange("netIncome", valueOfInput(e))} placeholder="e.g. 8500" hint="Leave blank if you do not know or do not want to say" />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-text-secondary mb-1.5">Additional income (e.g. rental, alimony)</label>
              <Input id="additionalIncome" type="number" value={data.additionalIncome} onChange={(e) => onChange("additionalIncome", valueOfInput(e))} placeholder="e.g. 500" />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-text-secondary mb-1.5">Income frequency</label>
              <Select id="incomeFrequency" value={data.incomeFrequency} onChange={(e) => onChange("incomeFrequency", valueOfSelect(e))} options={[
                { value: "monthly", label: "Monthly" },
                { value: "fortnightly", label: "Fortnightly" },
                { value: "weekly", label: "Weekly" },
              ]} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

interface ExpensesStepProps {
  data: ExpenseInfo;
  errors: Record<string, string>;
  touched: Record<string, boolean>;
  onChange: (field: keyof ExpenseInfo, value: string) => void;
}

function ExpensesStep({ data, errors, touched, onChange }: ExpensesStepProps) {
  const items: { key: keyof ExpenseInfo; label: string; placeholder: string; hint: string }[] = [
    { key: "rentOrBond", label: "Rent or bond", placeholder: "e.g. 4500", hint: "Your monthly rent or home loan repayment" },
    { key: "electricityWater", label: "Electricity and water", placeholder: "e.g. 600", hint: "Your monthly electricity and water bill" },
    { key: "groceries", label: "Groceries", placeholder: "e.g. 2500", hint: "Weekly shopping for your household" },
    { key: "transport", label: "Transport", placeholder: "e.g. 1200", hint: "Fuel, bus or train fares" },
    { key: "schoolFeesChildcare", label: "School fees and childcare", placeholder: "e.g. 800", hint: "School fees, daycare or afterschool care" },
    { key: "medicalExpenses", label: "Medical expenses", placeholder: "e.g. 400", hint: "Medical aid, medicines or doctor visits" },
    { key: "insurance", label: "Insurance", placeholder: "e.g. 300", hint: "House, car or life insurance" },
  ];
  return (
    <div className="space-y-6">
      <div>
        <h3 className="font-heading font-bold text-2xl text-primary mb-1">Monthly expenses</h3>
        <p className="text-sm text-text-secondary">These are your regular monthly payments. Estimated amounts are fine — we just need a realistic picture.</p>
      </div>
      <div className="space-y-5">
        {items.map((item) => (
          <div key={item.key}>
            <label className="block text-sm font-medium text-text-secondary mb-1.5">{item.label}</label>
            <Input id={item.key as string} type="number" value={data[item.key]} onChange={(e) => onChange(item.key, e.target.value as string)} placeholder={item.hint} />
          </div>
        ))}
        <div className="sm:col-span-2">
          <label className="block text-sm font-medium text-text-secondary mb-1.5">Other essential monthly expenses</label>
          <Input id="otherExpenses" type="number" value={data.otherExpenses} onChange={(e) => onChange("otherExpenses", e.target.value)} placeholder="e.g. 500" />
        </div>
        <div className="sm:col-span-2">
          <label className="block text-sm font-medium text-text-secondary mb-1.5">If you have other expenses, describe them</label>
          <Input id="otherExpensesDescription" value={data.otherExpensesDescription} onChange={(e) => onChange("otherExpensesDescription", e.target.value)} placeholder="e.g. Car insurance, tuition, phone" />
        </div>
      </div>
    </div>
  );
}

interface DebtStepProps {
  data: DebtInfo;
  errors: Record<string, string>;
  touched: Record<string, boolean>;
  onCheck: (field: keyof DebtInfo, value: boolean | string) => void;
  onInput: (field: keyof DebtInfo, value: string) => void;
}

function DebtStep({ data, errors, touched, onCheck, onInput }: DebtStepProps) {
  const addAccount = () => {
    const names = data.otherCreditAccountNames ? data.otherCreditAccountNames + "\nNew account added" : "New account added";
    const balances = data.otherCreditAccountBalances ? data.otherCreditAccountBalances + "\n" : "";
    const instalments = data.otherCreditAccountInstalments ? data.otherCreditAccountInstalments + "\n" : "";
    onInput("otherCreditAccountNames", names);
    onInput("otherCreditAccountBalances", balances);
    onInput("otherCreditAccountInstalments", instalments);
  };
  return (
    <div className="space-y-6">
      <div>
        <h3 className="font-heading font-bold text-2xl text-primary mb-1">Debt information</h3>
        <p className="text-sm text-text-secondary">Tell us about your existing financial obligations. Being honest helps us understand your full picture.</p>
      </div>
      <div className="rounded-xl border border-divider bg-primary-50/40 p-4">
        <p className="text-sm font-semibold text-text mb-3">Credit accounts (select all that apply)</p>
        <div className="grid sm:grid-cols-2 gap-3">
          {[
            { key: "personalLoans", label: "Personal loans", hint: "Bank or store personal loans" },
            { key: "creditCards", label: "Credit cards", hint: "Credit cards (bank, retail, etc.)" },
            { key: "retailAccounts", label: "Retail accounts", hint: "Lease/rent-to-own accounts" },
            { key: "vehicleFinance", label: "Vehicle finance", hint: "Car, bike or trailer financing" },
            { key: "homeLoans", label: "Home loans", hint: "Bond or home loan" },
            { key: "overdrafts", label: "Overdrafts", hint: "Bank account overdrafts" },
            { key: "microloans", label: "Microloans", hint: "Payday or short-term loans" },
            { key: "otherCreditAgreements", label: "Other credit", hint: "Describe below" },
          ].map((opt) => (
            <label key={opt.key} className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 transition-all ${data[opt.key as keyof DebtInfo] ? "border-royal bg-royal-50" : "border-divider hover:border-royal/40"}`}>
              <input type="checkbox" checked={Boolean(data[opt.key as keyof DebtInfo])} onChange={() => onCheck(opt.key as keyof DebtInfo, !!data[opt.key as keyof DebtInfo])} className="sr-only" />
              <span className={`w-4 h-4 rounded border flex items-center justify-center transition-all shrink-0 ${data[opt.key as keyof DebtInfo] ? "border-royal bg-royal/10" : "border-divider"}`}>
                {data[opt.key as keyof DebtInfo] && <svg className="w-3 h-3 text-white" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={3}><path strokeLinecap="round" strokeLinejoin="round" d="M4 10l4 4 8-8" /></svg>}
              </span>
              <span className="text-sm font-medium text-text">{opt.label}</span>
            </label>
          ))}
        </div>
      </div>
      {data.otherCreditAgreements && (
        <div className="rounded-xl border border-divider bg-primary-50/40 p-4">
          <p className="text-sm font-semibold text-text mb-3">Other credit agreements</p>
          <div className="space-y-3">
            <div className="grid sm:grid-cols-3 gap-3">
              <Input id="otherCreditAccountNames" value={data.otherCreditAccountNames} onChange={(e) => onInput("otherCreditAccountNames", e.target.value)} placeholder="Creditor name" />
              <Input id="otherCreditAccountBalances" type="number" value={data.otherCreditAccountBalances} onChange={(e) => onInput("otherCreditAccountBalances", e.target.value)} placeholder="Balance" hint="I don't know the exact balance" />
              <Input id="otherCreditAccountInstalments" type="number" value={data.otherCreditAccountInstalments} onChange={(e) => onInput("otherCreditAccountInstalments", e.target.value)} placeholder="Monthly instalment" hint="Leave blank if unknown" />
            </div>
            <Button type="button" variant="ghost" size="sm" onClick={addAccount} className="text-sm">+ Add another credit account</Button>
          </div>
        </div>
      )}
      <div className="space-y-5">
        <div className="rounded-xl border border-divider bg-primary-50/40 p-4">
          <p className="text-sm font-semibold text-text mb-3">Repayment difficulties</p>
          <div className="grid sm:grid-cols-2 gap-3">
            {[
              { key: "strugglingToRepay", label: "I am struggling to meet monthly repayments", hint: "I cannot keep up with my monthly debt payments" },
              { key: "missedPayments", label: "I have missed payments", hint: "I have missed one or more payments in the past 3 months" },
              { key: "collectionNotices", label: "I have received collection notices", hint: "From a credit provider" },
              { key: "legalNotices", label: "I have received legal notices or a summons", hint: "Please disclose any existing legal proceedings accurately" },
            ].map((opt) => (
              <label key={opt.key} className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 transition-all ${data[opt.key as keyof DebtInfo] ? "border-royal bg-royal-50" : "border-divider hover:border-royal/40"}`}>
                <input type="checkbox" checked={Boolean(data[opt.key as keyof DebtInfo])} onChange={() => onCheck(opt.key as keyof DebtInfo, !!data[opt.key as keyof DebtInfo])} className="sr-only" />
                <span className={`w-4 h-4 rounded border flex items-center justify-center transition-all shrink-0 ${data[opt.key as keyof DebtInfo] ? "border-royal bg-royal/10" : "border-divider"}`}>
                  {data[opt.key as keyof DebtInfo] && <svg className="w-3 h-3 text-white" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={3}><path strokeLinecap="round" strokeLinejoin="round" d="M4 10l4 4 8-8" /></svg>}
                </span>
                <span className="text-sm font-medium text-text">{opt.label}</span>
              </label>
            ))}
          </div>
        </div>
        <div className="rounded-xl border border-divider bg-primary-50/40 p-4">
          <label className="block text-sm font-medium text-text-secondary mb-3">Are you currently under debt review?</label>
          <div className="grid sm:grid-cols-3 gap-3">
            {[
              { value: "yes", label: "Yes" },
              { value: "no", label: "No" },
              { value: "not_sure", label: "Not sure" },
            ].map((opt) => (
              <label key={opt.value} className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 transition-all ${data.underDebtReview ? "border-royal bg-royal-50" : "border-divider hover:border-royal/40"}`}>
                <input type="radio" name="underDebtReview" checked={data.underDebtReview} onChange={() => onCheck("underDebtReview", opt.value === "yes")} className="sr-only" />
                <span className={`w-4 h-4 rounded border flex items-center justify-center transition-all shrink-0 ${data.underDebtReview ? "border-royal bg-royal/10" : "border-divider"}`}>
                  {data.underDebtReview && <svg className="w-3 h-3 text-white" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={3}><path strokeLinecap="round" strokeLinejoin="round" d="M4 10l4 4 8-8" /></svg>}
                </span>
                <span className="text-sm font-medium text-text">{opt.label}</span>
              </label>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

interface DocumentsStepProps {
  files: File[];
  onDrop: (files: File[]) => void;
  onRemove: (index: number) => void;
}

function DocumentsStep({ files, onDrop, onRemove }: DocumentsStepProps) {
  const uploadFiles = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) onDrop(Array.from(e.target.files));
  };
  return (
    <div className="space-y-6">
      <div>
        <h3 className="font-heading font-bold text-2xl text-primary mb-1">Documents</h3>
        <p className="text-sm text-text-secondary">Upload the documents we need to process your application. We will keep them secure.</p>
      </div>
      <div className="space-y-6">
        <div className="rounded-xl border border-divider bg-primary-50/40 p-4">
          <h4 className="text-sm font-semibold text-text mb-3">Essential documents</h4>
          <div className="grid sm:grid-cols-3 gap-3">
            {[
              { key: "id", label: "ID document", accept: "application/pdf,.jpg,.jpeg,.png" },
              { key: "payslip", label: "Recent payslip", accept: "application/pdf,.jpg,.jpeg,.png", hint: "If employed" },
              { key: "income", label: "Proof of income", accept: "application/pdf,.jpg,.jpeg,.png", hint: "If not employed" },
            ].map((item) => (
              <label key={item.key} className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 transition-all ${files.some((f) => f.name.includes(item.key)) ? "border-royal bg-royal-50" : "border-divider hover:border-royal/40"}`}>
                <input type="file" accept={item.accept} className="sr-only" onChange={uploadFiles} />
                <span className={`w-5 h-5 rounded border flex items-center justify-center transition-all shrink-0 ${files.some((f) => f.name.includes(item.key)) ? "border-royal bg-royal/10" : "border-divider"}`}>
                  {files.some((f) => f.name.includes(item.key)) && <svg className="w-3 h-3 text-white" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={3}><path strokeLinecap="round" strokeLinejoin="round" d="M4 10l4 4 8-8" /></svg>}
                </span>
                <span className="text-sm font-medium text-text">{item.label}</span>
                <span className="ml-auto text-xs text-text-secondary">PDF, JPG, PNG</span>
              </label>
            ))}
          </div>
        </div>
        <div className="rounded-xl border border-divider bg-primary-50/40 p-4">
          <h4 className="text-sm font-semibold text-text mb-3">Alternative documents</h4>
          <p className="text-xs text-text-secondary mb-3">If you do not have a payslip, upload these instead.</p>
          <div className="grid sm:grid-cols-2 gap-3">
            {[
              { key: "bankStatement", label: "Bank statement", hint: "Showing income deposits" },
              { key: "pensionStatement", label: "Pension statement", hint: "If you receive a pension" },
              { key: "businessIncome", label: "Business income proof", hint: "For self-employed applicants" },
              { key: "incomeExplanation", label: "Income explanation", hint: "If unemployed" },
            ].map((item) => (
              <label key={item.key} className="flex cursor-pointer items-center gap-3 rounded-xl border border-divider p-3 transition-all hover:border-royal/40">
                <span className="w-5 h-5 rounded border flex items-center justify-center transition-all shrink-0 border-divider">
                  {files.some((f) => f.name.includes(item.key)) && <svg className="w-3 h-3 text-white" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={3}><path strokeLinecap="round" strokeLinejoin="round" d="M4 10l4 4 8-8" /></svg>}
                </span>
                <span className="text-sm font-medium text-text">{item.label}</span>
                <span className="ml-auto text-xs text-text-secondary">PDF, JPG, PNG</span>
                <input type="file" accept=".pdf,.jpg,.jpeg,.png" className="sr-only" onChange={uploadFiles} />
              </label>
            ))}
          </div>
        </div>
        <div className="rounded-xl border border-divider bg-primary-50/40 p-4">
          <h4 className="text-sm font-semibold text-text mb-3">Optional supporting documents</h4>
          <p className="text-xs text-text-secondary mb-3">These are not required for your initial application. You can submit them later if you want to share them.</p>
          <div className="space-y-3">
            {[
              { key: "addressProof", label: "Proof of residential address", hint: "e.g. recent rates invoice, bank statement" },
              { key: "creditorStatements", label: "Existing creditor statements", hint: "If you want to share them" },
              { key: "creditAccountStatements", label: "Recent credit account statements", hint: "If you want to share them" },
              { key: "collectionLetters", label: "Collection letters or legal notices", hint: "If you want to share them" },
            ].map((item) => (
              <label key={item.key} className="flex cursor-pointer items-center gap-3 rounded-xl border border-divider p-3 transition-all hover:border-royal/40">
                <span className="w-5 h-5 rounded border flex items-center justify-center transition-all shrink-0 border-divider">
                  {files.some((f) => f.name.includes(item.key)) && <svg className="w-3 h-3 text-white" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={3}><path strokeLinecap="round" strokeLinejoin="round" d="M4 10l4 4 8-8" /></svg>}
                </span>
                <span className="text-sm font-medium text-text">{item.label}</span>
                <span className="ml-auto text-xs text-text-secondary">PDF, JPG, PNG</span>
                <input type="file" accept=".pdf,.jpg,.jpeg,.png" className="sr-only" onChange={uploadFiles} />
              </label>
            ))}
          </div>
        </div>
      </div>
      {files.length > 0 && (
        <div className="space-y-3">
          <h4 className="text-sm font-semibold text-text">Your uploads</h4>
          {files.map((file, i) => (
            <div key={i} className="flex items-center gap-3 rounded-xl border border-divider bg-primary-50/30 p-3">
              <div className="w-8 h-8 rounded flex items-center justify-center bg-royal/10 text-royal shrink-0">
                <svg className="w-4 h-4" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M12 16v-4m0 0l-4 4m4-4l4 4m-2-10V4m0 0l4 4m-4-4l-4 4m14-8H4m0 0l4 4m-4-4l-4 4" /></svg>
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-text truncate">{file.name}</p>
                <p className="text-xs text-text-secondary">{file.size > 1024 * 1024 ? `${(file.size / 1024 / 1024).toFixed(1)} MB` : `${Math.round(file.size / 1024)} KB`}</p>
              </div>
              <Button type="button" variant="ghost" size="sm" onClick={() => onRemove(i)}>
                <svg className="w-4 h-4" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
              </Button>
            </div>
          ))}
        </div>
      )}
      <div className="mt-4 rounded-xl border border-divider bg-primary-50/30 p-4">
        <h4 className="text-sm font-semibold text-text mb-2">File types and size</h4>
        <p className="text-xs text-text-secondary">Accepted formats: PDF, JPG, PNG. Maximum file size: 25 MB per file. Documents are stored privately and only accessible by authorised team members.</p>
      </div>
    </div>
  );
}

interface DeclarationStepProps {
  data: ConsentInfo;
  errors: Record<string, string>;
  touched: Record<string, boolean>;
  onCheck: (field: keyof ConsentInfo, value: boolean) => void;
}

function DeclarationStep({ data, errors, touched, onCheck }: DeclarationStepProps) {
  return (
    <div className="space-y-6">
      <div>
        <h3 className="font-heading font-bold text-2xl text-primary mb-1">Declaration and consent</h3>
        <p className="text-sm text-text-secondary">Please read and confirm the following before submitting your application.</p>
      </div>
      <div className="space-y-5">
        {[
          { key: "accurateInfo" as keyof ConsentInfo, label: "I confirm that the information I am providing is accurate and complete to the best of my knowledge.", hint: "You must answer truthfully. Deliberately providing false information may affect the assessment of your application." },
          { key: "consentToProcess" as keyof ConsentInfo, label: "I consent to Debt Review Exit processing my personal information for the purpose of this debt review application.", hint: "This includes your ID number (masked on screen), contact details and financial information." },
          { key: "termsAccepted" as keyof ConsentInfo, label: "I have read and agree to the Debt Review Exit Terms of Service.", hint: "You can read them at /legal/terms" },
          { key: "privacyPolicyAccepted" as keyof ConsentInfo, label: "I have read and agree to the Debt Review Exit Privacy Policy.", hint: "You can read them at /legal/privacy" },
          { key: "permissionToContact" as keyof ConsentInfo, label: "You may contact me regarding my application.", hint: "We may contact you by phone or email if we need more information." },
        ].map((item) => (
          <div key={item.key} className="flex items-start gap-3 rounded-xl border border-divider bg-primary-50/40 p-4">
            <Checkbox id={item.key} label={<span className="text-sm text-text">{item.label}</span>} checked={Boolean(data[item.key])} onChange={(checked) => onCheck(item.key, checked)} hint={item.hint} />
          </div>
        )
      )}
    </div>
      <div className="rounded-xl border border-divider bg-primary-50/40 p-4">
        <p className="text-xs font-semibold uppercase tracking-wider text-text-secondary mb-2">Important</p>
        <p className="text-xs text-text-secondary leading-relaxed">{COMPLIANCE_DISCLAIMER}</p>
      </div>
    </div>
  );
}

interface ReviewStepProps {
  data: ApplicationData;
  debtAccountNames: string;
  debtAccountBalances: string;
}

function ReviewStep({ data, debtAccountNames, debtAccountBalances }: ReviewStepProps) {
  const summary = (label: string, value: string | boolean | undefined, className = "text-primary") => (
    <div className="flex justify-between gap-4">
      <dt className="text-text-secondary">{label}</dt>
      <dd className={`text-right text-sm font-medium ${className}`}>{value ?? "—"}</dd>
    </div>
  );
  return (
    <div className="space-y-6">
      <div>
        <h3 className="font-heading font-bold text-2xl text-primary mb-1">Review and submit</h3>
        <p className="text-sm text-text-secondary">Please review your information before submitting. You can go back and make changes if needed.</p>
      </div>
      {[
        { label: "First name", value: data.personalInfo.firstName },
        { label: "Surname", value: data.personalInfo.surname },
        { label: "Email", value: data.personalInfo.email },
        { label: "ID number", value: data.personalInfo.idNumber ? maskId(data.personalInfo.idNumber) : "—" },
        { label: "Date of birth", value: data.personalInfo.dateOfBirth },
        { label: "Phone", value: data.personalInfo.phoneNumber },
        { label: "Residential address", value: data.personalInfo.residentialAddress },
        { label: "Province", value: data.personalInfo.province },
        { label: "Employment status", value: data.personalInfo.employmentStatus },
      ].map((item) => (
        <Card key={item.label}>
          <CardContent>
            <div className="flex justify-between gap-4"><dt className="text-text-secondary">{item.label}</dt><dd className="text-primary font-medium">{item.value ?? "—"}</dd></div>
          </CardContent>
        </Card>
      ))}
      {[
        { label: "Employer", value: data.employmentInfo.employerName },
        { label: "Occupation", value: data.employmentInfo.occupation },
        { label: "Gross income", value: data.employmentInfo.grossIncome },
        { label: "Net income", value: data.employmentInfo.netIncome },
      ].map((item) => data.employmentInfo.employmentStatus === "employed" ? (
        <Card key={item.label}><CardContent><div className="flex justify-between gap-4"><dt className="text-text-secondary">{item.label}</dt><dd className="text-primary font-medium">{item.value ?? "—"}</dd></div></CardContent></Card>
      ) : null)}
      {[
        { label: "Rent or bond", value: data.expensesInfo.rentOrBond },
        { label: "Electricity and water", value: data.expensesInfo.electricityWater },
        { label: "Groceries", value: data.expensesInfo.groceries },
        { label: "Transport", value: data.expensesInfo.transport },
        { label: "School fees and childcare", value: data.expensesInfo.schoolFeesChildcare },
        { label: "Medical expenses", value: data.expensesInfo.medicalExpenses },
        { label: "Insurance", value: data.expensesInfo.insurance },
        { label: "Other expenses", value: data.expensesInfo.otherExpenses },
        { label: "Other expenses description", value: data.expensesInfo.otherExpensesDescription },
      ].map((item) => (
        <Card key={item.label}><CardContent><div className="flex justify-between gap-4"><dt className="text-text-secondary">{item.label}</dt><dd className="text-primary font-medium">{item.value ?? "—"}</dd></div></CardContent></Card>
      ))}
      {[
        { label: "Active credit accounts", value: data.debtInfo.noOfActiveCreditAccounts },
        { label: "Personal loans", value: data.debtInfo.personalLoans ? "Yes" : "No" },
        { label: "Credit cards", value: data.debtInfo.creditCards ? "Yes" : "No" },
        { label: "Retail accounts", value: data.debtInfo.retailAccounts ? "Yes" : "No" },
        { label: "Vehicle finance", value: data.debtInfo.vehicleFinance ? "Yes" : "No" },
        { label: "Home loans", value: data.debtInfo.homeLoans ? "Yes" : "No" },
        { label: "Overdrafts", value: data.debtInfo.overdrafts ? "Yes" : "No" },
        { label: "Microloans", value: data.debtInfo.microloans ? "Yes" : "No" },
        { label: "Struggling to repay", value: data.debtInfo.strugglingToRepay ? "Yes" : "No" },
        { label: "Missed payments", value: data.debtInfo.missedPayments ? "Yes" : "No" },
        { label: "Collection notices", value: data.debtInfo.collectionNotices ? "Yes" : "No" },
        { label: "Legal notices / summons", value: data.debtInfo.legalNotices ? "Yes" : "No" },
        { label: "Under debt review", value: data.debtInfo.underDebtReview ? "Yes" : "No" },
      ].map((item) => (
        <Card key={item.label}><CardContent><div className="flex justify-between gap-4"><dt className="text-text-secondary">{item.label}</dt><dd className="text-primary font-medium">{item.value ?? "—"}</dd></div></CardContent></Card>
      ))}
      <Card>
        <CardContent>
          <p className="text-sm text-text-secondary mb-2">Other credit accounts</p>
          <dl className="gap-1 text-sm">
            {debtAccountNames ? <div className="flex justify-between gap-4"><dt className="text-text-secondary">Creditor</dt><dd className="text-primary font-medium">{debtAccountNames}</dd></div> : null}
            {debtAccountBalances ? <div className="flex justify-between gap-4"><dt className="text-text-secondary">Balance</dt><dd className="text-primary font-m">{debtAccountBalances}</dd></div> : null}
          </dl>
        </CardContent>
      </Card>
      {[
        { label: "Accurate information", value: data.consent.accurateInfo ? "Confirmed" : "Not confirmed" },
        { label: "Consent to process", value: data.consent.consentToProcess ? "Agreed" : "Not agreed" },
        { label: "Privacy policy", value: data.consent.privacyPolicyAccepted ? "Agreed" : "Not agreed" },
        { label: "Terms of service", value: data.consent.termsAccepted ? "Agreed" : "Not agreed" },
        { label: "Permission to contact", value: data.consent.permissionToContact ? "Agreed" : "Not agreed" },
      ].map((item) => (
        <Card key={item.label}><CardContent><div className="flex justify-between gap-4"><dt className="text-text-secondary">{item.label}</dt><dd className="text-primary font-medium">{item.value}</dd></div></CardContent></Card>
      ))}
    </div>
  );
}

// ---------- Main form ----------

const PROGRESS_STEPS = [
  { label: "Personal", icon: "M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" },
  { label: "Employment", icon: "M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8v8m0-8c-1.11 0-2.08-.402-2.599-1M12 8c1.657 0 3 .895 3 2s-1.343 2-3 2m0-8c-1.657 0-3 .895-3 2s1.343 2 3 2m0-8c-1.11 0 2.08.402 2.599 1" },
  { label: "Expenses", icon: "M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-10a1 1 0 011-1h3a1 1 0 011 1v10a1 1 0 01-1 1h-3a1 1 0 01-1-1z" },
  { label: "Debt", icon: "M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" },
  { label: "Documents", icon: "M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" },
  { label: "Declaration", icon: "M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" },
  { label: "Review", icon: "M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" },
];

// Flat handlers keyed by field name (matching the error/field names used in validateStep).
export function ApplicationForm() {
  const [step, setStep] = useState(0);
  const [data, setData] = useState<ApplicationData>({
    personalInfo: EMPTY_PERSONAL, employmentInfo: EMPTY_EMPLOYMENT,
    expensesInfo: EMPTY_EXPENSES, debtInfo: EMPTY_DEBT, consent: EMPTY_CONSENT,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [files, setFiles] = useState<File[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState("");

  const current = step;
  const total = PROGRESS_STEPS.length;

  // Update personal info field
  const setPersonal = (field: keyof PersonalInfo, value: string) => {
    setData(prev => ({ ...prev, personalInfo: { ...prev.personalInfo, [field]: value } }));
    if (errors[field as string]) {
      setErrors(prev => { const next = { ...prev }; delete next[field as string]; return next; });
    }
  };

  // Personal info change handlers
  const handleFirstNameChange = (e: ChangeEvent<HTMLInputElement>) => {
    setPersonal("firstName", e.target.value);
  };

  const handleSurnameChange = (e: ChangeEvent<HTMLInputElement>) => {
    setPersonal("surname", e.target.value);
  };

  const handleDateOfBirthChange = (e: ChangeEvent<HTMLInputElement>) => {
    setPersonal("dateOfBirth", e.target.value);
  };

  const handleGenderChange = (e: ChangeEvent<HTMLSelectElement>) => {
    setPersonal("gender", e.target.value);
  };

  const handlePhoneNumberChange = (e: ChangeEvent<HTMLInputElement>) => {
    setPersonal("phoneNumber", e.target.value);
  };

  const handleResidentialAddressChange = (e: ChangeEvent<HTMLInputElement>) => {
    setPersonal("residentialAddress", e.target.value);
  };

  const handleProvinceChange = (e: ChangeEvent<HTMLSelectElement>) => {
    setPersonal("province", e.target.value);
  };

  const handleEmploymentStatusChange = (e: ChangeEvent<HTMLSelectElement>) => {
    setPersonal("employmentStatus", e.target.value);
  };

  // Update employment info field
  const setEmployment = (field: keyof EmploymentInfo, value: string) => {
    setData(prev => ({ ...prev, employmentInfo: { ...prev.employmentInfo, [field]: value } }));
  };

  // Update employment status
  const setEmploymentStatus = (value: EmpStatus) => {
    setData(prev => ({ ...prev, employmentInfo: { ...prev.employmentInfo, employmentStatus: value } }));
  };

  // Update employment field
  const setEmploymentField = (field: keyof EmploymentInfo, value: string) => {
    setData(prev => ({ ...prev, employmentInfo: { ...prev.employmentInfo, [field]: value } }));
  };

  // Update expenses field
  const setExpenses = (field: keyof ExpenseInfo, value: string) => {
    setData(prev => ({ ...prev, expensesInfo: { ...prev.expensesInfo, [field]: value } }));
  };

  // Update debt field (boolean or string)
  const setDebt = (field: keyof DebtInfo, value: boolean | string) => {
    setData(prev => ({ ...prev, debtInfo: { ...prev.debtInfo, [field]: value } }));
  };

  // Update debt checkbox
  const setDebtCheck = (field: keyof DebtInfo, value: boolean | string) => {
    setData(prev => ({ ...prev, debtInfo: { ...prev.debtInfo, [field]: value } }));
  };

  // Update consent field
  const setConsent = (field: keyof ConsentInfo, value: boolean) => {
    setData(prev => ({ ...prev, consent: { ...prev.consent, [field]: value } }));
  };

  const touch = (field: string) => setTouched((prev) => ({ ...prev, [field]: true }));

  const validateStep = (): boolean => {
    const nextErrors: Record<string, string> = {};
    if (current === 0) {
      if (!data.personalInfo.firstName.trim()) nextErrors.firstName = "Please enter your first name.";
      if (!data.personalInfo.surname.trim()) nextErrors.surname = "Please enter your surname.";
      if (!data.personalInfo.idNumber.trim()) nextErrors.idNumber = "Please enter your ID number.";
      if (!data.personalInfo.email.trim()) nextErrors.email = "Please enter your email address.";
      else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.personalInfo.email.trim())) nextErrors.email = "Please enter a valid email address.";
      if (!data.personalInfo.phoneNumber.trim()) nextErrors.phoneNumber = "Please enter your phone number.";
      if (!data.personalInfo.residentialAddress.trim()) nextErrors.residentialAddress = "Please enter your residential address.";
      if (!data.personalInfo.province) nextErrors.province = "Please select your province.";
      if (!data.personalInfo.employmentStatus) nextErrors.employmentStatus = "Please select your employment status.";
    }
    if (current === 6) {
      Object.entries(data.consent).forEach(([key, value]) => {
        if (!value) nextErrors[key as string] = "Please accept this consent to continue.";
      });
      if (!data.consent.accurateInfo) nextErrors.accurateInfo = "Please confirm that your information is accurate.";
      if (!data.consent.consentToProcess) nextErrors.consentToProcess = "Please consent to the processing of your information.";
      if (!data.consent.privacyPolicyAccepted) nextErrors.privacyPolicyAccepted = "Please accept the Privacy Policy.";
      if (!data.consent.termsAccepted) nextErrors.termsAccepted = "Please accept the Terms of Service.";
      if (!data.consent.permissionToContact) nextErrors.permissionToContact = "Please give permission to contact you.";
    }
    setErrors(nextErrors);
    setTouched({});
    return Object.keys(nextErrors).length === 0;
  };

  const handleNext = () => {
    if (!validateStep()) return;
    if (current < total - 1) setStep((s) => s + 1);
  };

  const handleBack = () => {
    if (current > 0) setStep((s) => s - 1);
  };

  const handleSubmit = async () => {
    if (!validateStep()) return;
    setSubmitting(true);
    setSubmitError("");
    try {
      const body: Record<string, unknown> = { ...data };
      if (files.length > 0) {
        const fd = new FormData();
        fd.append("applicationData", JSON.stringify(data));
        for (const file of files) fd.append("files", file);
        const res = await fetch("/api/applications", {
          method: "POST",
          body: fd,
        });
        const result = await res.json();
        if (!res.ok || !result.ok) {
          setSubmitError(result.error || "Application could not be submitted. Please try again.");
          setSubmitting(false);
          return;
        }
        setSubmitted(result.referenceNumber);
      } else {
        const res = await fetch("/api/applications", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        });
        const result = await res.json();
        if (!res.ok || !result.ok) {
          setSubmitError(result.error || "Application could not be submitted. Please try again.");
          setSubmitting(false);
          return;
        }
        setSubmitted(result.referenceNumber);
      }
    } catch {
      setSubmitError("Application could not be submitted. Please try again.");
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12">
        <div className="bg-surface rounded-2xl border border-divider shadow-lg p-8 text-center max-w-lg mx-auto">
          <div className="mx-auto w-16 h-16 rounded-full bg-teal-50 flex items-center justify-center mb-5">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#20B99A" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12l5 5L20 7" /></svg>
          </div>
          <h2 className="font-heading font-bold text-2xl text-primary mb-2">Application submitted</h2>
          <p className="text-sm text-text-secondary leading-relaxed mb-6">
            Your application has been received. We have generated a reference number and our team will review it within 2 business days.
            You will be contacted shortly to discuss next steps.
          </p>
          <div className="bg-surface rounded-xl border border-divider p-4 text-left">
            <p className="text-xs font-semibold uppercase tracking-wider text-text-secondary">Application reference</p>
            <p className="text-lg font-heading font-bold text-primary">{submitted}</p>
          </div>
          <div className="mt-6 space-y-2 text-sm text-text-secondary">
            <p>• Our team will review your application within 2 business days.</p>
            <p>• You will be contacted if any further information or documents are needed.</p>
            <p>• Submission does not automatically mean approval or acceptance into debt review.</p>
          </div>
          <Button className="mt-6 w-full" onClick={() => window.location.href = "/"}>Return home</Button>
        </div>
      </div>
    );
  }

  const config = PROGRESS_STEPS[current];

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 lg:py-14">
      <div className="mb-10">
        <span className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-teal">
          <span className="w-2 h-2 rounded-full bg-teal" />Start your application
        </span>
        <h1 className="mt-3 font-heading font-bold text-3xl sm:text-4xl text-primary">Take the first step towards managing your debt.</h1>
        <p className="mt-4 text-text-secondary leading-relaxed max-w-2xl">
          Complete this secure application so our team can understand your financial situation and assess how we can assist you.
          The initial application is designed to be simple. You do not need to have every creditor statement or exact outstanding balance
          available. Provide the information you know, and our team can guide you through any additional requirements.
        </p>
      </div>

      <div className="mb-8">
        <div className="flex items-center gap-2">
          {PROGRESS_STEPS.map((s, i) => {
            const status: "completed" | "active" | "pending" = i < current ? "completed" : i === current ? "active" : "pending";
            return (
              <div key={s.label} className="flex flex-1 items-center gap-2 min-w-0">
                <div className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-semibold transition-all shrink-0 ${status === "completed" ? "bg-teal text-white" : status === "active" ? "bg-royal text-white ring-2 ring-royal/30" : "bg-surface text-text-secondary border border-divider"}`}>
                  {status === "completed" ? <svg className="w-4 h-4" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M4 10l4 4 8-8" /></svg> : i + 1}
                </div>
                <div className="min-w-0 flex-1">
                  <p className={`text-xs font-semibold truncate ${status === "completed" ? "text-teal-700" : status === "active" ? "text-royal" : "text-text-secondary"}`}>{s.label}</p>
                  <div className={`h-1.5 rounded-full overflow-hidden ${status === "completed" ? "bg-teal/60" : "bg-divider"}`} />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <Card>
        <CardContent className="p-6 sm:p-8">
          {current === 0 && <PersonalStep data={data.personalInfo} errors={errors} touched={touched} onChange={setPersonal} onTouch={touch} />}
          {current === 1 && <EmploymentStep data={data.employmentInfo} errors={errors} touched={touched} onChange={setEmployment} onStatusChange={setEmploymentStatus} />}
          {current === 2 && <ExpensesStep data={data.expensesInfo} errors={errors} touched={touched} onChange={setExpenses} />}
          {current === 3 && <DebtStep data={data.debtInfo} errors={errors} touched={touched} onCheck={setDebtCheck} onInput={setDebt} />}
          {current === 4 && <DocumentsStep files={files} onDrop={setFiles} onRemove={(i) => setFiles((prev) => prev.filter((_, idx) => idx !== i))} />}
          {current === 5 && <DeclarationStep data={data.consent} errors={errors} touched={touched} onCheck={setConsent} />}
          {current === 6 && <ReviewStep data={data} debtAccountNames={data.debtInfo.otherCreditAccountNames} debtAccountBalances={data.debtInfo.otherCreditAccountBalances} />}
        </CardContent>
        <CardActions className="flex flex-wrap items-center justify-between gap-4 border-t border-divider pt-6 pb-4">
          <Button type="button" variant="outline" onClick={handleBack} disabled={current === 0} className="min-w-[120px]">
            <svg className="w-4 h-4" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M19 12H5M11 18l-6-6 6-6" /></svg>Back
          </Button>
          {current < total - 1 ? (
            <Button type="button" onClick={handleNext} className="min-w-[140px]">Continue <span aria-hidden="true">→</span></Button>
          ) : (
            <Button type="button" onClick={handleSubmit} disabled={submitting} className="min-w-[140px]">
              {submitting ? "Submitting…" : "Submit application"}
            </Button>
          )}
        </CardActions>
      </Card>

      {submitError && <Alert variant="error" title="Submission failed">{submitError}</Alert>}
    </div>
  );
}
