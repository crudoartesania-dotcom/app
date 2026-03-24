const { Conversacion, Cita, Usuario } = require('../models');

class ConversacionesController {
  // Crear un nuevo mensaje en una conversación
  async create(req, res) {
    try {
      const { idCita, mensaje, tipo = 'texto' } = req.body;
      const idEmisor = req.user.dni;

      // Validaciones
      if (!idCita || !mensaje) {
        return res.status(400).json({
          success: false,
          message: 'ID de cita y mensaje son obligatorios'
        });
      }

      // Verificar que la cita existe y el usuario está involucrado
      const cita = await Cita.findByPk(idCita, {
        include: [
          { model: require('../models').Usuario, as: 'usuario' },
          { model: require('../models').Vendedor, as: 'vendedor', include: [{ model: require('../models').Usuario, as: 'usuario' }] }
        ]
      });

      if (!cita) {
        return res.status(404).json({
          success: false,
          message: 'Cita no encontrada'
        });
      }

      // Determinar el receptor basado en el rol del emisor
      let idReceptor;
      if (req.user.rol === 'cliente' && cita.dni === idEmisor) {
        idReceptor = cita.vendedor?.usuario?.dni;
      } else if (req.user.rol === 'vendedor') {
        // Verificar que el vendedor está asignado a esta cita
        const vendedor = await require('../models').Vendedor.findOne({ where: { dni: idEmisor } });
        if (vendedor && cita.idVendedor === vendedor.id) {
          idReceptor = cita.dni;
        } else {
          return res.status(403).json({
            success: false,
            message: 'No tienes permiso para enviar mensajes en esta conversación'
          });
        }
      } else {
        return res.status(403).json({
          success: false,
          message: 'No tienes permiso para enviar mensajes en esta conversación'
        });
      }

      if (!idReceptor) {
        return res.status(400).json({
          success: false,
          message: 'No se pudo determinar el receptor del mensaje'
        });
      }

      // Crear el mensaje
      const conversacion = await Conversacion.create({
        idCita,
        idEmisor,
        idReceptor,
        mensaje,
        tipo
      });

      res.status(201).json({
        success: true,
        message: 'Mensaje enviado exitosamente',
        conversacion
      });

    } catch (error) {
      console.error('Error creando conversación:', error);
      res.status(500).json({
        success: false,
        message: 'Error del servidor'
      });
    }
  }

  // Obtener conversaciones de una cita
  async getByCita(req, res) {
    try {
      const { idCita } = req.params;
      const userDni = req.user.dni;

      // Verificar que el usuario está involucrado en la cita
      const cita = await Cita.findByPk(idCita, {
        include: [
          { model: require('../models').Usuario, as: 'usuario' },
          { model: require('../models').Vendedor, as: 'vendedor', include: [{ model: require('../models').Usuario, as: 'usuario' }] }
        ]
      });

      if (!cita) {
        return res.status(404).json({
          success: false,
          message: 'Cita no encontrada'
        });
      }

      // Verificar permisos
      const esCliente = cita.dni === userDni;
      const esVendedor = cita.vendedor?.usuario?.dni === userDni;

      if (!esCliente && !esVendedor) {
        return res.status(403).json({
          success: false,
          message: 'No tienes permiso para ver esta conversación'
        });
      }

      const conversaciones = await Conversacion.findAll({
        where: { idCita },
        include: [
          {
            model: Usuario,
            as: 'emisor',
            attributes: ['dni', 'nombre', 'apellido', 'rol']
          },
          {
            model: Usuario,
            as: 'receptor',
            attributes: ['dni', 'nombre', 'apellido', 'rol']
          }
        ],
        order: [['fecha_creacion', 'ASC']]
      });

      res.json({
        success: true,
        conversaciones,
        cita: {
          id: cita.id,
          fecha: cita.fecha,
          hora: cita.hora,
          estado: cita.estado
        }
      });

    } catch (error) {
      console.error('Error obteniendo conversaciones:', error);
      res.status(500).json({
        success: false,
        message: 'Error del servidor'
      });
    }
  }

  // Obtener conversaciones del usuario actual
  async getMyConversations(req, res) {
    try {
      const userDni = req.user.dni;

      const conversaciones = await Conversacion.findAll({
        where: {
          [require('sequelize').Op.or]: [
            { idEmisor: userDni },
            { idReceptor: userDni }
          ]
        },
        include: [
          {
            model: Cita,
            as: 'cita',
            include: [
              { model: require('../models').Usuario, as: 'usuario', attributes: ['dni', 'nombre', 'apellido'] },
              { model: require('../models').Vehiculo, as: 'vehiculo', attributes: ['idVehiculo', 'modelo'], include: [{ model: require('../models').Marca, as: 'marca', attributes: ['nombre'] }] },
              { model: require('../models').Vendedor, as: 'vendedor', include: [{ model: require('../models').Usuario, as: 'usuario', attributes: ['dni', 'nombre', 'apellido'] }] }
            ]
          },
          {
            model: Usuario,
            as: 'emisor',
            attributes: ['dni', 'nombre', 'apellido', 'rol']
          },
          {
            model: Usuario,
            as: 'receptor',
            attributes: ['dni', 'nombre', 'apellido', 'rol']
          }
        ],
        order: [['fecha_creacion', 'DESC']]
      });

      // Agrupar por cita para mostrar conversaciones únicas
      const conversacionesPorCita = {};
      conversaciones.forEach(conv => {
        const citaId = conv.idCita;
        if (!conversacionesPorCita[citaId]) {
          conversacionesPorCita[citaId] = {
            cita: conv.cita,
            ultimoMensaje: conv,
            totalMensajes: 0,
            mensajesNoLeidos: 0
          };
        }
        conversacionesPorCita[citaId].totalMensajes++;

        // Contar mensajes no leídos (para el receptor actual)
        if (!conv.leido && conv.idReceptor === userDni) {
          conversacionesPorCita[citaId].mensajesNoLeidos++;
        }
      });

      res.json({
        success: true,
        conversaciones: Object.values(conversacionesPorCita)
      });

    } catch (error) {
      console.error('Error obteniendo conversaciones del usuario:', error);
      res.status(500).json({
        success: false,
        message: 'Error del servidor'
      });
    }
  }

  // Marcar mensajes como leídos
  async markAsRead(req, res) {
    try {
      const { idCita } = req.params;
      const userDni = req.user.dni;

      await Conversacion.update(
        { leido: true },
        {
          where: {
            idCita,
            idReceptor: userDni,
            leido: false
          }
        }
      );

      res.json({
        success: true,
        message: 'Mensajes marcados como leídos'
      });

    } catch (error) {
      console.error('Error marcando mensajes como leídos:', error);
      res.status(500).json({
        success: false,
        message: 'Error del servidor'
      });
    }
  }
}

module.exports = new ConversacionesController();