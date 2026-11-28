import type { RouteObject } from 'react-router-dom'
import App from './App'
import EditRestaurant from './screens/EditRestaurant'
import Me from './screens/Me'
import Nearby from './screens/Nearby'
import RestaurantPage from './screens/RestaurantPage'
import SearchFood from './screens/SearchFood'
import Today from './screens/Today'

export const routes: RouteObject[] = [
  {
    path: '/',
    element: <App />,
    children: [
      { index: true, element: <Today /> },
      { path: 'nearby', element: <Nearby /> },
      { path: 'search', element: <SearchFood /> },
      { path: 'me', element: <Me /> },
      { path: 'add', element: <EditRestaurant /> },
      { path: 'r/:id', element: <RestaurantPage /> },
      { path: 'r/:id/edit', element: <EditRestaurant /> },
    ],
  },
]
