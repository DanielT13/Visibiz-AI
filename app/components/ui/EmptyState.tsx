'use client'

interface EmptyStateProps {
  /** Emoji string or React node for the icon */
  icon?: React.ReactNode | string
  /** Main title for the empty state */
  title: string
  /** Optional description text */
  description?: string
  /** Optional action button */
  action?: {
    label: string
    onClick: () => void
  }
  /** Optional secondary action link */
  secondaryAction?: {
    label: string
    href: string
  }
  /** Additional CSS classes */
  className?: string
}

/**
 * Empty state component for displaying when no data is available.
 * Provides a friendly message and optional action to help users get started.
 * 
 * @example
 * <EmptyState
 *   icon="👥"
 *   title="Aucun contact pour le moment"
 *   description="Ajoutez vos premiers contacts pour commencer vos campagnes."
 *   action={{
 *     label: '+ Ajouter un contact',
 *     onClick: () => openModal(),
 *   }}
 * />
 */
export default function EmptyState({
  icon = '📭',
  title,
  description,
  action,
  secondaryAction,
  className = '',
}: EmptyStateProps) {
  return (
    <div 
      className={`
        flex flex-col items-center justify-center 
        py-12 px-4 text-center
        ${className}
      `.trim().replace(/\s+/g, ' ')}
    >
      {/* Icon */}
      <div 
        className="text-6xl mb-4 select-none" 
        aria-hidden="true"
      >
        {typeof icon === 'string' ? (
          <span role="img" aria-hidden="true">{icon}</span>
        ) : (
          icon
        )}
      </div>

      {/* Title */}
      <h3 className="text-lg font-semibold text-gray-900 mb-2">
        {title}
      </h3>

      {/* Description */}
      {description && (
        <p className="text-sm text-gray-500 max-w-sm mb-6">
          {description}
        </p>
      )}

      {/* Primary Action */}
      {action && (
        <button
          onClick={action.onClick}
          className="
            px-4 py-2.5 
            bg-blue-600 text-white 
            rounded-lg 
            hover:bg-blue-700 
            active:bg-blue-800
            transition-colors 
            font-medium
            focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2
          "
        >
          {action.label}
        </button>
      )}

      {/* Secondary Action */}
      {secondaryAction && (
        <a
          href={secondaryAction.href}
          className="
            mt-3 text-sm text-blue-600 
            hover:text-blue-700 
            hover:underline
            transition-colors
          "
        >
          {secondaryAction.label}
        </a>
      )}
    </div>
  )
}

/**
 * Pre-configured empty state for contacts page
 */
export function EmptyContacts({ onAddContact }: { onAddContact: () => void }) {
  return (
    <EmptyState
      icon="👥"
      title="Aucun contact pour le moment"
      description="Ajoutez vos premiers contacts pour commencer vos campagnes marketing et suivre vos conversations."
      action={{
        label: '+ Ajouter un contact',
        onClick: onAddContact,
      }}
    />
  )
}

/**
 * Pre-configured empty state for campaigns page
 */
export function EmptyCampaigns({ onCreateCampaign }: { onCreateCampaign: () => void }) {
  return (
    <EmptyState
      icon="📢"
      title="Aucune campagne"
      description="Créez votre première campagne pour atteindre vos clients et prospects via WhatsApp."
      action={{
        label: '+ Créer une campagne',
        onClick: onCreateCampaign,
      }}
    />
  )
}

/**
 * Pre-configured empty state for messages page
 */
export function EmptyMessages() {
  return (
    <EmptyState
      icon="💬"
      title="Aucun message"
      description="Vos conversations avec les contacts apparaîtront ici. Commencez par ajouter des contacts."
    />
  )
}

/**
 * Pre-configured empty state for templates page
 */
export function EmptyTemplates({ onCreateTemplate }: { onCreateTemplate: () => void }) {
  return (
    <EmptyState
      icon="📝"
      title="Aucun template"
      description="Créez des templates de messages WhatsApp pour gagner du temps dans vos campagnes."
      action={{
        label: '+ Créer un template',
        onClick: onCreateTemplate,
      }}
    />
  )
}

/**
 * Pre-configured empty state for analytics page
 */
export function EmptyAnalytics() {
  return (
    <EmptyState
      icon="📊"
      title="Pas encore de données"
      description="Les statistiques de vos campagnes et messages apparaîtront ici une fois que vous aurez envoyé des messages."
    />
  )
}

/**
 * Pre-configured empty state for businesses
 */
export function EmptyBusinesses({ onCreateBusiness }: { onCreateBusiness: () => void }) {
  return (
    <EmptyState
      icon="🏢"
      title="Aucune entreprise"
      description="Créez votre profil d'entreprise pour commencer à utiliser Visibiz AI."
      action={{
        label: '+ Créer mon entreprise',
        onClick: onCreateBusiness,
      }}
    />
  )
}

/**
 * Generic empty state for search results
 */
export function EmptySearchResults({ searchQuery }: { searchQuery?: string }) {
  return (
    <EmptyState
      icon="🔍"
      title="Aucun résultat trouvé"
      description={
        searchQuery
          ? `Aucun résultat pour "${searchQuery}". Essayez avec d'autres termes.`
          : "Aucun résultat ne correspond à votre recherche."
      }
    />
  )
}
