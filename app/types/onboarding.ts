export type OnboardingAction =
  | 'create_business'
  | 'connect_whatsapp'
  | 'add_contacts'
  | 'create_template'
  | 'ready'

export interface OnboardingChecklistItem {
  key: string
  label: string
  completed: boolean
  route: string
}

export interface OnboardingNextStep {
  action: OnboardingAction
  route: string
  message: string
  businessId?: string
  checklist: OnboardingChecklistItem[]
}
