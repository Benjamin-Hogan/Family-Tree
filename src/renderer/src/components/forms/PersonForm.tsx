import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import type { Person, Gender, VitalStatus, PartialDate } from '@shared/types/person'

// Converts empty string / NaN / undefined → undefined, otherwise to integer
const optionalYear = z.preprocess(
  (v) => {
    if (v === '' || v === null || v === undefined) return undefined
    const n = Number(v)
    return Number.isNaN(n) ? undefined : Math.floor(n)
  },
  z.number().int().min(1).max(9999).optional()
)

const optionalMonth = z.preprocess(
  (v) => {
    if (v === '' || v === null || v === undefined) return undefined
    const n = Number(v)
    return Number.isNaN(n) ? undefined : Math.floor(n)
  },
  z.number().int().min(1).max(12).optional()
)

const optionalDay = z.preprocess(
  (v) => {
    if (v === '' || v === null || v === undefined) return undefined
    const n = Number(v)
    return Number.isNaN(n) ? undefined : Math.floor(n)
  },
  z.number().int().min(1).max(31).optional()
)

const personSchema = z.object({
  firstName: z.string().min(1, 'First name is required'),
  middleName: z.string().optional(),
  lastName: z.string().min(1, 'Last name is required'),
  maidenName: z.string().optional(),
  prefix: z.string().optional(),
  suffix: z.string().optional(),
  nickname: z.string().optional(),
  gender: z.enum(['male', 'female', 'nonbinary', 'unknown']),
  vitalStatus: z.enum(['living', 'deceased', 'unknown']),
  birthDay: optionalDay,
  birthMonth: optionalMonth,
  birthYear: optionalYear,
  birthPlace: z.string().optional(),
  deathDay: optionalDay,
  deathMonth: optionalMonth,
  deathYear: optionalYear,
  deathPlace: z.string().optional(),
  occupation: z.string().optional(),
  nationality: z.string().optional(),
  religion: z.string().optional(),
  education: z.string().optional(),
  notes: z.string().optional()
})

type PersonFormValues = z.infer<typeof personSchema>

interface PersonFormProps {
  initialValues?: Partial<Person>
  onSubmit: (person: Omit<Person, 'id' | 'generation'>) => void
  onCancel: () => void
  submitLabel?: string
  existingPersons?: Person[] // for duplicate detection
}

function toInputVal(n: number | undefined): string {
  return n !== undefined && n !== null ? String(n) : ''
}

export function PersonForm({ initialValues, onSubmit, onCancel, submitLabel = 'Save', existingPersons = [] }: PersonFormProps) {
  const {
    register,
    handleSubmit,
    control,
    formState: { errors }
  } = useForm<PersonFormValues>({
    resolver: zodResolver(personSchema),
    defaultValues: {
      firstName: initialValues?.firstName ?? '',
      middleName: initialValues?.middleName ?? '',
      lastName: initialValues?.lastName ?? '',
      maidenName: initialValues?.maidenName ?? '',
      prefix: initialValues?.prefix ?? '',
      suffix: initialValues?.suffix ?? '',
      nickname: initialValues?.nickname ?? '',
      gender: initialValues?.gender ?? 'unknown',
      vitalStatus: initialValues?.vitalStatus ?? 'unknown',
      birthDay: initialValues?.birthDate?.day,
      birthMonth: initialValues?.birthDate?.month,
      birthYear: initialValues?.birthDate?.year,
      birthPlace: initialValues?.birthPlace ?? '',
      deathDay: initialValues?.deathDate?.day,
      deathMonth: initialValues?.deathDate?.month,
      deathYear: initialValues?.deathDate?.year,
      deathPlace: initialValues?.deathPlace ?? '',
      occupation: initialValues?.occupation ?? '',
      nationality: initialValues?.nationality ?? '',
      religion: initialValues?.religion ?? '',
      education: initialValues?.education ?? '',
      notes: initialValues?.notes ?? ''
    }
  })

  const onFormSubmit = (values: PersonFormValues) => {
    const birthDate: PartialDate | undefined =
      values.birthYear || values.birthMonth || values.birthDay
        ? {
            year: values.birthYear,
            month: values.birthMonth,
            day: values.birthDay
          }
        : undefined

    const deathDate: PartialDate | undefined =
      values.deathYear || values.deathMonth || values.deathDay
        ? {
            year: values.deathYear,
            month: values.deathMonth,
            day: values.deathDay
          }
        : undefined

    onSubmit({
      firstName: values.firstName,
      middleName: values.middleName || undefined,
      lastName: values.lastName,
      maidenName: values.maidenName || undefined,
      prefix: values.prefix || undefined,
      suffix: values.suffix || undefined,
      nickname: values.nickname || undefined,
      gender: values.gender as Gender,
      vitalStatus: values.vitalStatus as VitalStatus,
      birthDate,
      birthPlace: values.birthPlace || undefined,
      deathDate,
      deathPlace: values.deathPlace || undefined,
      occupation: values.occupation || undefined,
      nationality: values.nationality || undefined,
      religion: values.religion || undefined,
      education: values.education || undefined,
      notes: values.notes || undefined
    })
  }

  // ── Validation warnings (non-blocking) ──────────────────────────────────────
  const watchedFirst = useWatch({ control, name: 'firstName', defaultValue: '' })
  const watchedLast  = useWatch({ control, name: 'lastName',  defaultValue: '' })
  const watchedBY    = useWatch({ control, name: 'birthYear'  })
  const watchedDY    = useWatch({ control, name: 'deathYear'  })

  const warnings: string[] = []

  // Death before birth
  if (watchedBY && watchedDY && Number(watchedDY) < Number(watchedBY)) {
    warnings.push('⚠️ Death year is earlier than birth year.')
  }

  // Implausible lifespan (> 120 years)
  if (watchedBY && watchedDY && Number(watchedDY) - Number(watchedBY) > 120) {
    warnings.push('⚠️ Lifespan exceeds 120 years — double-check the dates.')
  }

  // Duplicate detection (skip if editing existing person)
  const potentialDuplicates = !initialValues?.id && watchedFirst && watchedLast
    ? existingPersons.filter(
        (p) =>
          p.firstName?.toLowerCase() === watchedFirst.toLowerCase() &&
          p.lastName?.toLowerCase() === watchedLast.toLowerCase()
      )
    : []

  return (
    <form onSubmit={handleSubmit(onFormSubmit)} noValidate className="space-y-5">
      {/* Name Section */}
      <div>
        <h3 className="text-sm font-semibold text-gray-700 mb-3 uppercase tracking-wide">Name</h3>
        <div className="space-y-2">
          <div className="grid grid-cols-12 gap-2">
            <input {...register('prefix')} placeholder="Prefix" className="input text-sm col-span-2" />
            <input
              {...register('firstName')}
              placeholder="First Name *"
              className={`input text-sm col-span-3 ${errors.firstName ? 'border-red-400' : ''}`}
            />
            <input {...register('middleName')} placeholder="Middle Name(s)" className="input text-sm col-span-4" />
            <input
              {...register('lastName')}
              placeholder="Last Name *"
              className={`input text-sm col-span-2 ${errors.lastName ? 'border-red-400' : ''}`}
            />
            <input {...register('suffix')} placeholder="Sfx" className="input text-sm col-span-1" />
          </div>
          {(errors.firstName || errors.lastName) && (
            <p className="text-xs text-red-500">
              {errors.firstName?.message ?? errors.lastName?.message}
            </p>
          )}
          <div className="grid grid-cols-2 gap-2">
            <input {...register('maidenName')} placeholder="Maiden Name" className="input text-sm" />
            <input {...register('nickname')} placeholder="Nickname / Known As" className="input text-sm" />
          </div>
        </div>
      </div>

      {/* Vital Stats */}
      <div>
        <h3 className="text-sm font-semibold text-gray-700 mb-3 uppercase tracking-wide">Vital Stats</h3>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs text-gray-500 mb-1">Gender</label>
            <select {...register('gender')} className="input text-sm w-full">
              <option value="unknown">Unknown</option>
              <option value="male">Male</option>
              <option value="female">Female</option>
              <option value="nonbinary">Non-binary</option>
            </select>
          </div>
          <div>
            <label className="block text-xs text-gray-500 mb-1">Status</label>
            <select {...register('vitalStatus')} className="input text-sm w-full">
              <option value="unknown">Unknown</option>
              <option value="living">Living</option>
              <option value="deceased">Deceased</option>
            </select>
          </div>
        </div>
      </div>

      {/* Birth */}
      <div>
        <h3 className="text-sm font-semibold text-gray-700 mb-3 uppercase tracking-wide">Birth</h3>
        <div className="grid grid-cols-3 gap-2 mb-2">
          <div>
            <label className="block text-xs text-gray-400 mb-1">Day (1–31)</label>
            <input
              {...register('birthDay')}
              type="number"
              placeholder="DD"
              defaultValue={toInputVal(initialValues?.birthDate?.day)}
              className={`input text-sm w-full ${errors.birthDay ? 'border-red-400 ring-1 ring-red-300' : ''}`}
            />
            {errors.birthDay && <p className="text-xs text-red-500 mt-0.5">{errors.birthDay.message}</p>}
          </div>
          <div>
            <label className="block text-xs text-gray-400 mb-1">Month (1–12)</label>
            <input
              {...register('birthMonth')}
              type="number"
              placeholder="MM"
              defaultValue={toInputVal(initialValues?.birthDate?.month)}
              className={`input text-sm w-full ${errors.birthMonth ? 'border-red-400 ring-1 ring-red-300' : ''}`}
            />
            {errors.birthMonth && <p className="text-xs text-red-500 mt-0.5">{errors.birthMonth.message}</p>}
          </div>
          <div>
            <label className="block text-xs text-gray-400 mb-1">Year</label>
            <input
              {...register('birthYear')}
              type="number"
              placeholder="YYYY"
              defaultValue={toInputVal(initialValues?.birthDate?.year)}
              className={`input text-sm w-full ${errors.birthYear ? 'border-red-400 ring-1 ring-red-300' : ''}`}
            />
            {errors.birthYear && <p className="text-xs text-red-500 mt-0.5">{errors.birthYear.message}</p>}
          </div>
        </div>
        <input {...register('birthPlace')} placeholder="Birth Place" className="input text-sm w-full" />
      </div>

      {/* Death */}
      <div>
        <h3 className="text-sm font-semibold text-gray-700 mb-3 uppercase tracking-wide">Death</h3>
        <div className="grid grid-cols-3 gap-2 mb-2">
          <div>
            <label className="block text-xs text-gray-400 mb-1">Day (1–31)</label>
            <input
              {...register('deathDay')}
              type="number"
              placeholder="DD"
              defaultValue={toInputVal(initialValues?.deathDate?.day)}
              className="input text-sm w-full"
            />
          </div>
          <div>
            <label className="block text-xs text-gray-400 mb-1">Month (1–12)</label>
            <input
              {...register('deathMonth')}
              type="number"
              placeholder="MM"
              defaultValue={toInputVal(initialValues?.deathDate?.month)}
              className="input text-sm w-full"
            />
          </div>
          <div>
            <label className="block text-xs text-gray-400 mb-1">Year</label>
            <input
              {...register('deathYear')}
              type="number"
              placeholder="YYYY"
              defaultValue={toInputVal(initialValues?.deathDate?.year)}
              className="input text-sm w-full"
            />
          </div>
        </div>
        <input {...register('deathPlace')} placeholder="Death Place" className="input text-sm w-full" />
      </div>

      {/* Additional Info */}
      <div>
        <h3 className="text-sm font-semibold text-gray-700 mb-3 uppercase tracking-wide">Additional Info</h3>
        <div className="grid grid-cols-2 gap-3">
          <input {...register('occupation')} placeholder="Occupation" className="input text-sm" />
          <input {...register('nationality')} placeholder="Nationality" className="input text-sm" />
          <input {...register('religion')} placeholder="Religion" className="input text-sm" />
          <input {...register('education')} placeholder="Education" className="input text-sm" />
        </div>
      </div>

      {/* Notes */}
      <div>
        <label className="block text-xs text-gray-500 mb-1 uppercase tracking-wide font-semibold">Notes</label>
        <textarea
          {...register('notes')}
          rows={3}
          placeholder="Any additional notes about this person…"
          className="input text-sm w-full resize-none"
        />
      </div>

      {/* Duplicate warning */}
      {potentialDuplicates.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-lg px-3 py-2.5 text-sm text-amber-800">
          <strong>Possible duplicate:</strong> {potentialDuplicates.map((p) =>
            [p.firstName, p.lastName, p.birthDate?.year ? `(b. ${p.birthDate.year})` : ''].filter(Boolean).join(' ')
          ).join(', ')} already exists. Continue if this is a different person.
        </div>
      )}

      {/* Date/logic warnings */}
      {warnings.length > 0 && (
        <div className="space-y-1">
          {warnings.map((w, i) => (
            <div key={i} className="bg-red-50 border border-red-200 rounded-lg px-3 py-2 text-xs text-red-700">{w}</div>
          ))}
        </div>
      )}

      {/* Actions */}
      <div className="flex gap-3 justify-end pt-2 border-t border-gray-100">
        <button type="button" onClick={onCancel} className="btn-secondary">
          Cancel
        </button>
        <button type="submit" className="btn-primary">
          {submitLabel}
        </button>
      </div>
    </form>
  )
}
