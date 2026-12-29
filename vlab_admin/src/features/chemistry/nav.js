/** The sections of the laboratory. The menu and the dashboard use the same groups in the same order. */
import { Atom, Box, Boxes, BookOpen, ClipboardList, FileText, FlaskConical, FlaskRound, GraduationCap, Home, Save, TestTubes } from 'lucide-react'

export const NAV = [
  { items: [{ view: 'home', name: 'Dashboard', icon: Home }] },
  { name: 'Learn', icon: BookOpen, text: 'Start with the elements and molecules behind every experiment.', items: [
    { view: 'periodic', name: 'Periodic Table', icon: Atom, note: '118 elements and their atomic structure' },
    { view: 'learn', name: 'Learning Resources', icon: GraduationCap, note: 'Molecular models and data sources' },
  ] },
  { name: 'Explore', icon: Box, text: 'Look up substances and reactions, or watch them in 3D.', items: [
    { view: 'inventory', name: 'Chemical Inventory', icon: Boxes, note: 'Properties, hazards and stock' },
    { view: 'reactions', name: 'Reaction Library', icon: FlaskRound, note: 'Equations, conditions and observations' },
    { view: 'simulations', name: '3D Simulations', icon: Box, note: 'Atoms, bonds, reactions, gases and more' },
  ] },
  { name: 'Practise', icon: FlaskConical, text: 'Work at the bench yourself. Guided steps lead to a report.', items: [
    { view: 'experiments', name: 'Experiments', icon: TestTubes, note: 'Guided steps, calculations and a report' },
    { view: 'workspace', name: 'Laboratory Workspace', icon: FlaskConical, note: 'Mix, heat and measure freely in 3D' },
  ] },
  { name: 'You', items: [
    { view: 'attempts', name: 'My Experiments', icon: ClipboardList },
    { view: 'saved', name: 'Saved Experiments', icon: Save },
    { view: 'reports', name: 'Experiment Reports', icon: FileText },
  ] },
]
const VIEWS = NAV.flatMap((g) => g.items.map((n) => n.view))

/** The page an address asks for. Links that name only an item open the page of that item. */
export const viewOf = (s) => (VIEWS.includes(s.view) ? s.view : s.sim ? 'simulations' : s.element ? 'periodic' : s.experiment || s.saved ? 'workspace' : s.report ? 'reports' : 'home')
