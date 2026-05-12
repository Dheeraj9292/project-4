import React, { useState, useEffect } from 'react';
import { 
  format, 
  startOfMonth, 
  endOfMonth, 
  startOfWeek, 
  endOfWeek, 
  eachDayOfInterval, 
  isSameMonth, 
  isSameDay, 
  addMonths, 
  subMonths,
  addDays,
  setHours,
  setMinutes
} from 'date-fns';
import { 
  ChevronLeft, 
  ChevronRight, 
  Plus, 
  Sparkles, 
  Calendar as CalendarIcon, 
  Clock, 
  AlertCircle,
  MoreVertical,
  LogOut,
  User as UserIcon,
  Search,
  CheckCircle2,
  BrainCircuit,
  MessageSquare,
  ArrowRight
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { auth, signInWithGoogle } from './lib/firebase';
import { onAuthStateChanged, User, signOut } from 'firebase/auth';
import { 
  CalendarEvent, 
  subscribeToEvents, 
  addEvent, 
  updateEvent, 
  deleteEvent 
} from './services/eventService';
import { optimizeSchedule, getDailyTips, OptimizationResult } from './services/aiService';

// shadcn components
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Toaster } from '@/components/ui/sonner';
import { toast } from 'sonner';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [currentDate, setCurrentDate] = useState(new Date());
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [isEventModalOpen, setIsEventModalOpen] = useState(false);
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [optimizing, setOptimizing] = useState(false);
  const [aiSuggestions, setAiSuggestions] = useState<string[]>([]);
  const [optimizationResult, setOptimizationResult] = useState<OptimizationResult | null>(null);
  const [activeTab, setActiveTab] = useState<'dashboard' | 'schedule' | 'strategy' | 'settings'>('dashboard');

  // New Event Form State
  const [eventTitle, setEventTitle] = useState('');
  const [eventTime, setEventTime] = useState('09:00');
  const [eventDuration, setEventDuration] = useState('60');
  const [eventPriority, setEventPriority] = useState<'low' | 'medium' | 'high'>('medium');
  const [eventCategory, setEventCategory] = useState('Work');

  useEffect(() => {
    const unsubscribeAuth = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setLoading(false);
    });
    return () => unsubscribeAuth();
  }, []);

  useEffect(() => {
    if (user) {
      const unsubscribeEvents = subscribeToEvents(user.uid, (newEvents) => {
        setEvents(newEvents);
      });
      return () => unsubscribeEvents();
    }
  }, [user]);

  useEffect(() => {
    if (user && events.length > 0 && aiSuggestions.length === 0) {
        getDailyTips(events).then(setAiSuggestions);
    }
  }, [user, events]);

  const handleHandleAddEvent = async () => {
    if (!user || !selectedDate) return;
    
    const [hours, minutes] = eventTime.split(':').map(Number);
    const startTime = setMinutes(setHours(selectedDate, hours), minutes);
    const endTime = addDays(startTime, 0); // Temporary end time calculation
    // Duration in minutes
    const end = addDays(startTime, 0);
    const actualEndTime = new Date(startTime.getTime() + parseInt(eventDuration) * 60000);

    try {
      await addEvent(user.uid, {
        title: eventTitle,
        startTime,
        endTime: actualEndTime,
        duration: parseInt(eventDuration),
        priority: eventPriority,
        category: eventCategory,
        status: 'scheduled'
      });
      toast.success('Event Added!');
      setIsEventModalOpen(false);
      resetForm();
    } catch (error) {
      toast.error('Failed to add event');
    }
  };

  const resetForm = () => {
    setEventTitle('');
    setEventTime('09:00');
    setEventDuration('60');
    setEventPriority('medium');
    setEventCategory('Work');
  };

  const handleOptimize = async () => {
    if (!user || events.length === 0) {
        toast.info("Add some events first!");
        return;
    }
    setOptimizing(true);
    try {
      const result = await optimizeSchedule(events, {
        workingHours: { start: "09:00", end: "18:00" }
      });
      setOptimizationResult(result);
      toast.success("Schedule Optimized!");
    } catch (error) {
      toast.error("AI Optimization failed");
    } finally {
      setOptimizing(false);
    }
  };

  const applyOptimization = async () => {
    if (!user || !optimizationResult) return;
    
    try {
        for (const optimized of optimizationResult.optimizedEvents) {
            await updateEvent(user.uid, optimized.id, {
                startTime: new Date(optimized.newStartTime),
                endTime: new Date(optimized.newEndTime),
                status: 'scheduled'
            });
        }
        setOptimizationResult(null);
        toast.success("Changes applied to calendar");
    } catch (error) {
        toast.error("Failed to apply changes");
    }
  };

  if (loading) return (
    <div className="h-screen w-screen flex flex-col items-center justify-center bg-white">
      <div className="text-2xl font-black uppercase tracking-tighter">Initializing Chronos...</div>
      <div className="mt-4 text-xs text-gray-400 uppercase tracking-widest animate-pulse">Syncing AI Core</div>
    </div>
  );

  if (!user) return (
    <div className="h-screen w-screen flex flex-col items-center justify-center bg-white p-4 overflow-hidden relative">
      <div className="absolute inset-0 z-0 overflow-hidden pointer-events-none">
        <div className="absolute top-[10%] left-[5%] text-[300px] font-black opacity-[0.03] select-none pointer-events-none italic font-serif">14</div>
      </div>
      
      <motion.div 
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        className="z-10 text-center max-w-3xl px-6"
      >
        <div className="flex justify-center mb-12">
            <div className="p-1 px-3 bg-blue-600 text-white text-[10px] font-black uppercase tracking-[0.3em] rounded transform -rotate-3">Next-Gen</div>
        </div>
        <h1 className="text-[120px] font-black mb-8 tracking-tighter leading-[0.8] uppercase flex flex-col items-center">
            <span>CHRONOS</span>
            <span className="text-blue-600 italic font-serif opacity-90">STUDIO</span>
        </h1>
        <p className="text-gray-500 text-sm mb-16 font-bold uppercase tracking-[0.4em] max-w-lg mx-auto">
          AI-Powered Schedule Optimization for High-Stakes Productivity
        </p>
        <div className="flex flex-col sm:flex-row gap-4 justify-center">
          <Button 
            onClick={signInWithGoogle}
            className="bg-black hover:bg-gray-900 text-white btn-bold px-16 group"
          >
            Initialize System <ArrowRight className="w-4 h-4 ml-4 transition-transform group-hover:translate-x-1" />
          </Button>
          <Button 
            onClick={() => setUser({ uid: 'guest-user', displayName: 'Guest Developer', photoURL: 'https://api.dicebear.com/7.x/avataaars/svg?seed=guest' } as any)}
            variant="outline"
            className="border-2 border-black hover:bg-gray-100 btn-bold px-16"
          >
            Guest Access (Dev Mode)
          </Button>
        </div>
      </motion.div>
    </div>
  );

  // Calendar Logic
  const monthStart = startOfMonth(currentDate);
  const monthEnd = endOfMonth(monthStart);
  const startDate = startOfWeek(monthStart);
  const endDate = endOfWeek(monthEnd);
  const calendarDays = eachDayOfInterval({ start: startDate, end: endDate });

  return (
    <div className="min-h-screen bg-white flex flex-col h-screen overflow-hidden">
      <nav className="h-20 border-b border-aura-border px-10 flex items-center justify-between bg-white z-50">
        <div className="flex items-center gap-12">
            <h1 className="text-2xl font-black tracking-tighter uppercase">CHRONOS<span className="text-blue-600 italic font-serif lowercase text-xl">ai</span></h1>
            <nav className="hidden lg:flex gap-8 text-[10px] font-black uppercase tracking-[0.2em] text-gray-400">
                <button onClick={() => setActiveTab('dashboard')} className={`${activeTab === 'dashboard' ? 'text-black' : 'hover:text-black'} transition-colors cursor-pointer`}>Dashboard</button>
                <button onClick={() => setActiveTab('schedule')} className={`${activeTab === 'schedule' ? 'text-black' : 'hover:text-black'} transition-colors cursor-pointer`}>Schedule</button>
                <button onClick={() => setActiveTab('strategy')} className={`${activeTab === 'strategy' ? 'text-black' : 'hover:text-black'} transition-colors cursor-pointer`}>Strategy</button>
                <button onClick={() => setActiveTab('settings')} className={`${activeTab === 'settings' ? 'text-black' : 'hover:text-black'} transition-colors cursor-pointer`}>Settings</button>
            </nav>
        </div>

        <div className="flex items-center gap-6">
            <div className="hidden md:flex items-center gap-4 text-right pr-6 border-r border-aura-border">
                <div>
                    <p className="text-[9px] font-black uppercase tracking-tighter text-gray-400">Daily Efficiency</p>
                    <p className="text-xl font-black text-blue-600">84%</p>
                </div>
            </div>
            
            <div className="flex items-center gap-3">
                <img 
                    src={user.photoURL || ''} 
                    alt="avatar" 
                    className="w-10 h-10 rounded-full border border-aura-border grayscale hover:grayscale-0 transition-all cursor-pointer" 
                />
                <Button variant="ghost" size="icon" onClick={() => signOut(auth)} className="hover:bg-red-50 hover:text-red-600">
                    <LogOut className="w-4 h-4" />
                </Button>
            </div>
        </div>
      </nav>

      <div className="flex flex-1 overflow-hidden">
        {/* Main Content Area */}
        <main className="flex-1 flex overflow-hidden border-r border-aura-border">
          {activeTab === 'dashboard' && (
            <section className="flex-1 flex flex-col relative p-10">
                <div className="absolute top-0 right-10 pointer-events-none">
                    <span className="text-[10px] font-black uppercase tracking-[0.4em] text-gray-300 [writing-mode:vertical-rl] h-60 opacity-50">
                        {format(currentDate, 'MMMM / yyyy')}
                    </span>
                </div>

                <header className="mb-12 flex items-baseline gap-6 relative">
                    <span className="text-[160px] font-black italic font-serif opacity-[0.04] absolute -left-12 -top-16 select-none leading-none">
                        {format(currentDate, 'd')}
                    </span>
                    <div className="relative pl-2">
                        <h2 className="text-7xl font-black tracking-tighter leading-none mb-2">{format(currentDate, 'EEEE')}</h2>
                        <div className="flex gap-4 items-center">
                            <p className="text-gray-400 text-[10px] font-black uppercase tracking-widest">{events.length} Tasks Total</p>
                            <span className="w-1 h-1 bg-gray-300 rounded-full"></span>
                            <p className="text-blue-600 text-[10px] font-black uppercase tracking-widest">{events.filter(e => e.priority === 'high').length} Critical Priority</p>
                        </div>
                    </div>
                </header>

                <ScrollArea className="flex-1 -mx-4 px-4 pb-12">
                    <div className="space-y-4 pr-4">
                        {calendarDays.filter(d => isSameDay(d, currentDate)).length > 0 && (
                            events.filter(e => isSameDay(e.startTime, currentDate)).sort((a, b) => a.startTime.getTime() - b.startTime.getTime()).map((event) => (
                                <motion.div 
                                    key={event.id}
                                    initial={{ opacity: 0, y: 10 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    className="group flex items-center justify-between p-6 bg-white border border-aura-border rounded-2xl shadow-sm hover:border-blue-500 transition-all hover:shadow-md cursor-pointer"
                                >
                                    <div className="flex gap-8 items-center">
                                        <div className={`w-1.5 h-14 rounded-full ${
                                            event.priority === 'high' ? 'bg-red-500 shadow-[0_0_10px_rgba(239,68,68,0.3)]' :
                                            event.priority === 'medium' ? 'bg-blue-500 shadow-[0_0_10px_rgba(37,99,235,0.3)]' :
                                            'bg-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.3)]'
                                        }`}></div>
                                        <div>
                                            <p className="text-[10px] font-black uppercase tracking-[0.2em] text-gray-400 mb-1">
                                                {format(event.startTime, 'hh:mm aa')} — {format(event.endTime, 'hh:mm aa')}
                                            </p>
                                            <h3 className="text-xl font-bold tracking-tight">{event.title}</h3>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-4">
                                        <Badge variant="outline" className={`btn-bold h-fit px-4 py-1.5 ${
                                            event.priority === 'high' ? 'bg-red-50 text-red-600 border-red-100' :
                                            event.priority === 'medium' ? 'bg-blue-50 text-blue-600 border-blue-100' :
                                            'bg-emerald-50 text-emerald-600 border-emerald-100'
                                        }`}>
                                            {event.priority}
                                        </Badge>
                                        <Button variant="ghost" size="icon" onClick={(e) => { e.stopPropagation(); deleteEvent(user.uid, event.id!); }}>
                                            <AlertCircle className="w-4 h-4 text-gray-300 hover:text-red-500 transition-colors" />
                                        </Button>
                                    </div>
                                </motion.div>
                            ))
                        )}
                        {events.filter(e => isSameDay(e.startTime, currentDate)).length === 0 && (
                            <div className="py-20 text-center border-2 border-dashed border-aura-border rounded-2xl opacity-40">
                                <p className="text-[10px] font-black uppercase tracking-[0.4em]">Zero Conflicts Detected</p>
                            </div>
                        )}
                    </div>
                </ScrollArea>
                
                <div className="absolute bottom-10 right-10 flex gap-4">
                    <Button 
                        size="icon" 
                        className="w-16 h-16 rounded-full bg-black hover:bg-gray-800 text-white shadow-2xl" 
                        onClick={() => { setSelectedDate(currentDate); setIsEventModalOpen(true); }}
                    >
                        <Plus className="w-8 h-8" />
                    </Button>
                </div>
            </section>
          )}

          {activeTab === 'schedule' && (
            <section className="flex-1 p-10 flex flex-col overflow-hidden">
                <header className="mb-10">
                    <h2 className="text-4xl font-black uppercase tracking-tighter mb-2">Master Schedule</h2>
                    <p className="text-[10px] font-black uppercase tracking-widest text-gray-400">Total Operational Horizon</p>
                </header>
                <ScrollArea className="flex-1">
                    <div className="grid grid-cols-1 gap-4 pr-4">
                        {events.length > 0 ? (
                            events.sort((a, b) => a.startTime.getTime() - b.startTime.getTime()).map((event) => (
                                <div key={event.id} className="p-6 border border-aura-border rounded-2xl flex justify-between items-center bg-white shadow-sm">
                                    <div>
                                        <p className="text-[9px] font-black text-blue-600 uppercase mb-1">{format(event.startTime, 'MMM d, yyyy')}</p>
                                        <h4 className="text-lg font-bold">{event.title}</h4>
                                        <p className="text-xs text-gray-400">{format(event.startTime, 'HH:mm')} - {format(event.endTime, 'HH:mm')}</p>
                                    </div>
                                    <Badge variant="outline" className="uppercase font-black text-[9px]">{event.category}</Badge>
                                </div>
                            ))
                        ) : (
                            <div className="text-center py-20 border-2 border-dashed border-gray-100 rounded-2xl">
                                <p className="text-gray-400 text-xs font-bold uppercase tracking-widest">No Events Found</p>
                            </div>
                        )}
                    </div>
                </ScrollArea>
            </section>
          )}

          {activeTab === 'strategy' && (
            <section className="flex-1 p-10 flex flex-col overflow-hidden">
                <header className="mb-12">
                    <h2 className="text-4xl font-black uppercase tracking-tighter mb-2">Efficiency Analysis</h2>
                    <p className="text-[10px] font-black uppercase tracking-widest text-blue-600">AI-Powered Strategic Insights</p>
                </header>
                <div className="grid grid-cols-2 gap-8 mb-12">
                    <Card className="rounded-3xl border-2 border-black shadow-[10px_10px_0px_rgba(0,0,0,0.05)]">
                        <CardHeader><CardTitle className="text-sm font-black uppercase">Cognitive Load</CardTitle></CardHeader>
                        <CardContent><p className="text-6xl font-black text-blue-600">72%</p></CardContent>
                    </Card>
                    <Card className="rounded-3xl border-2 border-black shadow-[10px_10px_0px_rgba(0,0,0,0.05)]">
                        <CardHeader><CardTitle className="text-sm font-black uppercase">Task Completion</CardTitle></CardHeader>
                        <CardContent><p className="text-6xl font-black text-emerald-600">94%</p></CardContent>
                    </Card>
                </div>
                <div className="p-10 bg-gray-50 rounded-3xl border border-gray-100">
                    <h3 className="text-lg font-black uppercase tracking-tight mb-6 flex items-center gap-3">
                        <Sparkles className="w-5 h-5 text-blue-600" />
                        AI Strategic Recommendations
                    </h3>
                    <ul className="space-y-4">
                        {aiSuggestions.map((tip, i) => (
                            <li key={i} className="flex gap-4 items-start">
                                <div className="w-2 h-2 rounded-full bg-blue-600 mt-2"></div>
                                <p className="text-sm text-gray-600 leading-relaxed font-medium">{tip}</p>
                            </li>
                        ))}
                    </ul>
                </div>
            </section>
          )}

          {activeTab === 'settings' && (
            <section className="flex-1 p-10 flex flex-col overflow-hidden">
                <header className="mb-12">
                    <h2 className="text-4xl font-black uppercase tracking-tighter mb-2">System Config</h2>
                    <p className="text-[10px] font-black uppercase tracking-widest text-gray-400">Environment Parameters</p>
                </header>
                <div className="space-y-10 max-w-xl">
                    <div className="space-y-4">
                        <Label className="text-[10px] font-black uppercase tracking-widest">Active Working Hours</Label>
                        <div className="grid grid-cols-2 gap-4">
                            <Input placeholder="09:00" defaultValue="09:00" className="h-14 font-black rounded-xl" />
                            <Input placeholder="18:00" defaultValue="18:00" className="h-14 font-black rounded-xl" />
                        </div>
                    </div>
                    <div className="space-y-4">
                        <Label className="text-[10px] font-black uppercase tracking-widest">Notification Threshold</Label>
                        <Select defaultValue="immediate">
                            <SelectTrigger className="h-14 font-black rounded-xl"><SelectValue /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="immediate">IMMEDIATE_ACTION</SelectItem>
                                <SelectItem value="buffered">BUFFERED_SYNC</SelectItem>
                                <SelectItem value="disabled">SILENT_MODE</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                    <Button className="btn-bold bg-black text-white px-12">Save Configuration</Button>
                </div>
            </section>
          )}
        </main>

        {/* AI Insight Sidbar */}
        <aside className="w-1/3 bg-white p-12 flex flex-col">
            <div className="mb-12">
                <h4 className="text-[11px] font-black uppercase tracking-[0.3em] text-blue-600 mb-8 border-l-4 border-blue-600 pl-4">Optimization Engine</h4>
                <div className="space-y-6">
                    {aiSuggestions.map((tip, i) => (
                        <div key={i} className={`p-6 rounded-2xl border transition-all ${i === 0 ? 'bg-blue-50 border-blue-100' : 'bg-gray-50 border-gray-100'}`}>
                            <p className={`text-[10px] font-black uppercase tracking-wider mb-3 ${i === 0 ? 'text-blue-800' : 'text-gray-400'}`}>
                                {i === 0 ? 'Strategic Priority' : 'Performance Tip'}
                            </p>
                            <p className={`text-sm leading-relaxed ${i === 0 ? 'text-blue-900 font-medium' : 'text-gray-600'}`}>{tip}</p>
                        </div>
                    ))}
                    {events.length === 0 && <p className="text-center text-xs text-gray-400 italic">Deploying AI agents... Add tasks to initialize.</p>}
                </div>
            </div>

            <div className="mt-auto">
                <h4 className="text-[11px] font-black uppercase tracking-[0.3em] text-gray-400 mb-6 pl-4 border-l-4 border-gray-100">Schedule Horizon</h4>
                <div className="flex gap-4 mb-10">
                    {[subMonths(currentDate, 0), addMonths(currentDate, 1), addMonths(currentDate, 2)].map((date, i) => (
                        <div key={i} className={`flex-1 h-20 rounded-xl flex flex-col items-center justify-center border transition-all cursor-pointer ${format(date, 'M') === format(currentDate, 'M') ? 'bg-black text-white shadow-xl scale-110' : 'bg-white border-aura-border hover:bg-gray-50'}`} onClick={() => setCurrentDate(date)}>
                            <span className="text-[10px] font-black uppercase tracking-tighter opacity-60">{format(date, 'MMM')}</span>
                            <span className="text-xl font-black">{format(date, 'yy')}</span>
                        </div>
                    ))}
                </div>
                <Button 
                    className="w-full btn-bold py-8 bg-blue-600 hover:bg-blue-700 text-white group"
                    onClick={handleOptimize}
                    disabled={optimizing}
                >
                    {optimizing ? 'Synchronizing Optimization...' : 'Optimize Schedule'}
                    {!optimizing && <BrainCircuit className="w-4 h-4 ml-3 group-hover:scale-125 transition-transform" />}
                </Button>
            </div>
        </aside>
      </div>

      {/* Bottom Status Rail */}
      <footer className="h-12 bg-black text-white px-10 flex items-center justify-between text-[10px] font-black uppercase tracking-[0.3em] select-none">
        <div className="flex gap-8 items-center">
            <span>Local: {format(new Date(), 'HH:mm:ss')}</span>
            <span className="text-gray-700">|</span>
            <span className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-blue-500 shadow-[0_0_8px_rgba(59,130,246,0.8)]"></span>
                Status: Verified
            </span>
        </div>
        <div className="flex gap-8 items-center">
            <span className="text-gray-500">Chronos v0.4.2</span>
            <span className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                AI Agent: Active
            </span>
        </div>
      </footer>

      {/* AI Optimization Review Drawer/Sheet */}
      {optimizationResult && (
        <div className="fixed bottom-12 right-12 z-[100] max-w-lg w-full">
            <motion.div 
                initial={{ opacity: 0, scale: 0.9, y: 20 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                className="bg-white border-2 border-black rounded-3xl shadow-[20px_20px_0px_rgba(0,0,0,0.1)] p-10 relative overflow-hidden"
            >
                <div className="flex items-center gap-4 mb-8">
                    <div className="p-3 bg-blue-600 rounded-full">
                        <Sparkles className="text-white w-6 h-6" />
                    </div>
                    <h3 className="text-2xl font-black uppercase tracking-tighter">Strategic Realignment</h3>
                </div>
                <ScrollArea className="max-h-80 mb-8 px-2">
                    <div className="space-y-6 pr-4 border-l-2 border-gray-100 pl-6">
                        {optimizationResult.optimizedEvents.map((opt, i) => (
                            <div key={i} className="flex gap-4 group">
                                <div className="text-right min-w-[70px]">
                                    <p className="text-xs font-black text-blue-600 uppercase tracking-tighter">{format(new Date(opt.newStartTime), 'HH:mm')}</p>
                                    <p className="text-[9px] font-bold text-gray-400 uppercase">New Start</p>
                                </div>
                                <div className="flex-1">
                                    <p className="font-bold text-lg leading-tight mb-2 uppercase tracking-tighter">{events.find(e => e.id === opt.id)?.title}</p>
                                    <p className="text-xs text-gray-500 leading-relaxed italic border-l-2 border-blue-200 pl-3">“{opt.justification}”</p>
                                </div>
                            </div>
                        ))}
                    </div>
                </ScrollArea>
                <div className="flex gap-4">
                    <Button onClick={applyOptimization} className="flex-1 btn-bold bg-blue-600 hover:bg-blue-700 text-white">Execute Realignment</Button>
                    <Button variant="outline" onClick={() => setOptimizationResult(null)} className="flex-1 btn-bold border-gray-200 hover:border-black transition-all">Discard Plan</Button>
                </div>
            </motion.div>
        </div>
      )}

      {/* Add Event Dialog */}
      <Dialog open={isEventModalOpen} onOpenChange={setIsEventModalOpen}>
        <DialogContent className="bg-white border-aura-border text-aura-text max-w-2xl rounded-3xl p-10">
          <DialogHeader>
            <DialogTitle className="text-4xl font-black uppercase tracking-tighter mb-4">
                Initialize <span className="text-blue-600 italic font-serif opacity-80">Task</span>
            </DialogTitle>
            <p className="text-[10px] font-black uppercase tracking-[0.4em] text-gray-400 border-l-4 border-gray-200 pl-4">
                Target Date: {selectedDate ? format(selectedDate, 'MMMM d, yyyy') : ''}
            </p>
          </DialogHeader>
          <div className="space-y-8 py-8">
            <div className="space-y-3">
              <Label className="text-[10px] font-black uppercase tracking-widest text-gray-400">Objective Identifier</Label>
              <Input 
                placeholder="SYSTEM_ARCH_REVIEW_OR_SIMILAR" 
                value={eventTitle}
                onChange={e => setEventTitle(e.target.value)}
                className="bg-gray-50 border-aura-border h-16 text-lg font-bold rounded-2xl focus:ring-blue-600 focus:border-blue-600"
              />
            </div>
            <div className="grid grid-cols-2 gap-8">
              <div className="space-y-3">
                <Label className="text-[10px] font-black uppercase tracking-widest text-gray-400">Temporal Start</Label>
                <Input type="time" value={eventTime} onChange={e => setEventTime(e.target.value)} className="bg-gray-50 border-aura-border h-14 font-black rounded-xl" />
              </div>
              <div className="space-y-3">
                <Label className="text-[10px] font-black uppercase tracking-widest text-gray-400">Duration Vector</Label>
                <Select value={eventDuration} onValueChange={setEventDuration}>
                    <SelectTrigger className="bg-gray-50 border-aura-border h-14 font-black rounded-xl"><SelectValue /></SelectTrigger>
                    <SelectContent>
                        <SelectItem value="15">15 MiN</SelectItem>
                        <SelectItem value="30">30 MiN</SelectItem>
                        <SelectItem value="45">45 MiN</SelectItem>
                        <SelectItem value="60">1 HouR</SelectItem>
                        <SelectItem value="90">1.5 HouRS</SelectItem>
                        <SelectItem value="120">2 HouRS</SelectItem>
                    </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-8">
              <div className="space-y-3">
                <Label className="text-[10px] font-black uppercase tracking-widest text-gray-400">Priority Tier</Label>
                <Select value={eventPriority} onValueChange={(val: any) => setEventPriority(val)}>
                    <SelectTrigger className="bg-gray-50 border-aura-border h-14 font-black rounded-xl uppercase"><SelectValue /></SelectTrigger>
                    <SelectContent>
                        <SelectItem value="low" className="uppercase font-black text-emerald-600">Low_Tier</SelectItem>
                        <SelectItem value="medium" className="uppercase font-black text-blue-600">Med_Tier</SelectItem>
                        <SelectItem value="high" className="uppercase font-black text-red-600">High_Tier</SelectItem>
                    </SelectContent>
                </Select>
              </div>
              <div className="space-y-3">
                <Label className="text-[10px] font-black uppercase tracking-widest text-gray-400">Sector Classification</Label>
                <Select value={eventCategory} onValueChange={setEventCategory}>
                    <SelectTrigger className="bg-gray-50 border-aura-border h-14 font-black rounded-xl uppercase"><SelectValue /></SelectTrigger>
                    <SelectContent>
                        <SelectItem value="Work">Corporate</SelectItem>
                        <SelectItem value="Study">Research</SelectItem>
                        <SelectItem value="Personal">Internal</SelectItem>
                        <SelectItem value="Fitness">Biologic</SelectItem>
                    </SelectContent>
                </Select>
              </div>
            </div>
          </div>
          <DialogFooter className="gap-4">
            <Button variant="ghost" onClick={() => setIsEventModalOpen(false)} className="btn-bold text-gray-400 hover:text-black">Abort</Button>
            <Button className="bg-blue-600 hover:bg-black text-white btn-bold px-12" onClick={handleHandleAddEvent}>Establish Event</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Toaster theme="light" position="bottom-right" richColors />
    </div>
  );
}
