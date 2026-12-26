import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  // Can still change until the first upload to a store; after that it is fixed for good.
  appId: 'io.github.andreyshchukin.cargoandcannons',
  appName: 'Cargo & Cannons',
  webDir: 'dist',
  // Shown while the page loads and wherever it does not reach: walnut, as in the cabin.
  backgroundColor: '#2a180cff',
}

export default config
