import { Lightbulb, Sun, Moon, Menu, X } from "lucide-react";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { useState, useEffect } from "react";
import "./App.css";

import mqtt from 'mqtt';

export default function App() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [data, setData] = useState([]);
  const [currentData, setCurrentData] = useState({
    lightLevel: 0,
    redLed: 0,
    yellowLed: 0,
    whiteLed: 0,
    timestamp: new Date().toLocaleTimeString(),
    ldrRaw: 0,
    pir: 0,
    servo: 0
  });
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    connectMQTT();
  }, []);

  const connectMQTT = () => {
    const client = mqtt.connect('wss://l46d1e5e.ala.us-east-1.emqxsl.com:8084/mqtt', {
      username: 'big-data-001',
      password: '1Q2W3E4R5T6Y',
      clientId: 'dashboard-' + Math.random().toString(16).substr(2, 8),
      keepalive: 60,
      reconnectPeriod: 3000,
      clean: true
    });

    client.on('connect', () => {
      console.log('✅ Conectado a MQTT');
      setConnected(true);
      client.subscribe('alumbrado/datos', (err) => {
        if (err) console.error('❌ Error al suscribirse:', err);
        else console.log('📡 Suscrito a alumbrado/datos');
      });
    });

    client.on('message', (topic, message) => {
      const msg = message.toString();
      console.log("📥 Mensaje recibido crudo:", msg);

      try {
        const data = JSON.parse(msg);
        const timestamp = new Date().toLocaleTimeString();

        let redLed = 0, yellowLed = 0, whiteLed = 0;
        let tipoLuz = "Ninguno";

        switch(data.estado) {
          case 0: redLed = 1; tipoLuz = "Rojo"; break;
          case 1: yellowLed = 1; tipoLuz = "Amarillo"; break;
          case 2: whiteLed = 1; tipoLuz = "Blanco"; break;
        }

        const lightLevel = Math.max(0, Math.min(100, (4095 - data.ldr) / 4095 * 100));

        setCurrentData({
          lightLevel: Math.round(lightLevel),
          redLed,
          yellowLed,
          whiteLed,
          timestamp,
          ldrRaw: data.ldr,
          pir: data.pir,
          servo: data.servo
        });

        setData(prev => {
          const newPoint = { 
            time: timestamp, 
            lightLevel: Math.round(lightLevel), 
            redLed, yellowLed, whiteLed, 
            ldrRaw: data.ldr,
            tipoLuz
          };
          return [...prev, newPoint].slice(-20);
        });
      } catch (err) {
        console.error("⚠️ Error procesando mensaje:", err);
      }
    });

    client.on('error', (error) => {
      console.error('❌ Error MQTT:', error);
      setConnected(false);
    });

    client.on('close', () => {
      console.warn('⚠️ Desconectado de MQTT (intentando reconectar...)');
      setConnected(false);
    });
  };

  return (
    <div className="dashboard">
      {sidebarOpen && (
        <div className="overlay" onClick={() => setSidebarOpen(false)} />
      )}

      <aside className={`sidebar ${sidebarOpen ? 'sidebar-open' : ''}`}>
        <div className="sidebar-header">
          <h2>IoT Dashboard</h2>
          <button onClick={() => setSidebarOpen(false)} className="close-btn">
            <X size={24} />
          </button>
        </div>
        <nav>
          <a href="#" className="nav-link"><span className="nav-icon">📊</span> Monitoreo</a>
        </nav>
      </aside>

      <main className="main">
        <header className="header">
          <div className="header-left">
            <button onClick={() => setSidebarOpen(true)} className="menu-btn">
              <Menu size={24} />
            </button>
            <h1>Monitoreo IoT</h1>
          </div>
          <div className="header-right">
            <div className={`status-indicator ${connected ? 'connected' : 'disconnected'}`}></div>
            <span className="status-text">{connected ? 'Conectado' : 'Desconectado'}</span>
            <span className="last-update">Última actualización: {currentData.timestamp}</span>
          </div>
        </header>

        <div className="content">
          <section className="cards">
            <div className={`card card-red-led ${currentData.redLed ? 'led-active' : 'led-inactive'}`}>
              <div className="card-icon"><Sun color="white" size={24}/></div>
              <div className="card-info">
                <p className="label">LED Rojo (Día)</p>
                <p className="value">{currentData.redLed ? 'ENCENDIDO' : 'APAGADO'}</p>
                <p className="trend trend-positive">LDR: {currentData.ldrRaw} | Luz: {currentData.lightLevel}%</p>
              </div>
            </div>

            <div className={`card card-yellow-led ${currentData.yellowLed ? 'led-active' : 'led-inactive'}`}>
              <div className="card-icon"><Lightbulb color="white" size={24}/></div>
              <div className="card-info">
                <p className="label">LED Amarillo (Tarde)</p>
                <p className="value">{currentData.yellowLed ? 'ENCENDIDO' : 'APAGADO'}</p>
                <p className="trend trend-neutral">PIR: {currentData.pir ? 'Movimiento' : 'Sin movimiento'}</p>
              </div>
            </div>

            <div className={`card card-white-led ${currentData.whiteLed ? 'led-active' : 'led-inactive'}`}>
              <div className="card-icon"><Moon color="white" size={24}/></div>
              <div className="card-info">
                <p className="label">LED Blanco (Noche)</p>
                <p className="value">{currentData.whiteLed ? 'ENCENDIDO' : 'APAGADO'}</p>
                <p className="trend trend-negative">Servo: {currentData.servo}°</p>
              </div>
            </div>
          </section>

          <div className="charts-grid">
            <section className="chart chart-light">
              <div className="chart-header">
                <h2>Nivel de Luz Ambiente</h2>
                <div className="chart-legend">
                  <div className="legend-item">
                    <div className="legend-color legend-light"></div>
                    <span>Luminosidad (%) y tipo de LED</span>
                  </div>
                </div>
              </div>
              <div className="chart-container">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={data} margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
                    <XAxis dataKey="time" stroke="rgba(255,255,255,0.7)" fontSize={12} />
                    <YAxis stroke="rgba(255,255,255,0.7)" fontSize={12} />
                    <Tooltip 
                      contentStyle={{
                        backgroundColor: 'rgba(15, 23, 42, 0.95)',
                        border: '1px solid rgba(255,255,255,0.1)',
                        borderRadius: '12px',
                        color: 'white'
                      }}
                      formatter={(value, name) => {
                        if (name === "lightLevel") return [`${value}`, `Nivel de Luz (${data[data.length-1]?.tipoLuz || 'Ninguno'})`];
                        return [value, name];
                      }}
                    />

                    <Line type="monotone" dataKey="lightLevel" stroke="#fbbf24" strokeWidth={3} dot={false} name="Nivel de Luz" />

                    <Line type="stepAfter" dataKey="redLed" stroke="#ef4444" strokeWidth={2} name="LED Rojo" dot={false} />
                    <Line type="stepAfter" dataKey="yellowLed" stroke="#facc15" strokeWidth={2} name="LED Amarillo" dot={false} />
                    <Line type="stepAfter" dataKey="whiteLed" stroke="#f9fafb" strokeWidth={2} name="LED Blanco" dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}
