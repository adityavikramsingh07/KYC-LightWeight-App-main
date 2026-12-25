import { createRoot } from 'react-dom/client'
import Apply from './Apply.jsx'
import Review from './Review.jsx'
import './styles.css'

createRoot(document.getElementById('root')).render(location.pathname === '/review' ? <Review /> : <Apply />)
