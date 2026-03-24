const { Vehiculo } = require('../models');

class VehiculosController {
  // Crear vehículo
  async create(req, res) {
    try {
      const {
        idVehiculo,
        idMarca,
        modelo,
        anio,
        precio,
        km,
        stock,
        color,
        fotos,
        descripcion
      } = req.body;

      // Validaciones
      if (!idVehiculo || !idMarca || !modelo || !anio || !precio || km === undefined) {
        return res.status(400).json({
          success: false,
          message: 'Campos obligatorios: idVehiculo, idMarca, modelo, anio, precio, km'
        });
      }

      // Verificar que la marca existe
      const marca = await require('../models').Marca.findByPk(idMarca);
      if (!marca) {
        return res.status(400).json({
          success: false,
          message: 'La marca especificada no existe'
        });
      }

      // Verificar si el vehículo ya existe
      const existingVehicle = await Vehiculo.findByPk(idVehiculo);
      if (existingVehicle) {
        return res.status(400).json({
          success: false,
          message: 'Ya existe un vehículo con ese ID'
        });
      }

      // Crear vehículo
      const newVehicle = await Vehiculo.create({
        idVehiculo,
        idMarca,
        modelo,
        anio: parseInt(anio),
        precio: parseFloat(precio),
        km: parseInt(km),
        stock: stock ? parseInt(stock) : 1,
        color,
        fotos: fotos ? JSON.parse(fotos) : null,
        descripcion
      });

      res.status(201).json({
        success: true,
        message: 'Vehículo creado exitosamente',
        vehicle: newVehicle
      });

    } catch (error) {
      console.error('Error creando vehículo:', error);
      res.status(500).json({
        success: false,
        message: 'Error del servidor'
      });
    }
  }

  // Obtener todos los vehículos activos
  async getAll(req, res) {
    try {
      const vehicles = await Vehiculo.findAll({
        where: { activo: true },
        include: [
          {
            model: require('../models').Marca,
            as: 'marca',
            attributes: ['id', 'nombre', 'descripcion']
          }
        ],
        order: [['fecha_creacion', 'DESC']]
      });

      res.json({
        success: true,
        vehicles
      });

    } catch (error) {
      console.error('Error obteniendo vehículos:', error);
      res.status(500).json({
        success: false,
        message: 'Error del servidor'
      });
    }
  }

  // Obtener todos los vehículos (incluyendo inactivos) - admin
  async getAllAdmin(req, res) {
    try {
      const vehicles = await Vehiculo.findAll({
        include: [
          {
            model: require('../models').Marca,
            as: 'marca',
            attributes: ['id', 'nombre', 'descripcion']
          }
        ],
        order: [['fecha_creacion', 'DESC']]
      });

      res.json({
        success: true,
        vehicles
      });

    } catch (error) {
      console.error('Error obteniendo vehículos:', error);
      res.status(500).json({
        success: false,
        message: 'Error del servidor'
      });
    }
  }

  // Actualizar vehículo
  async update(req, res) {
    try {
      const { id } = req.params;
      const updates = req.body;

      // Validaciones
      if (!id) {
        return res.status(400).json({
          success: false,
          message: 'ID de vehículo requerido'
        });
      }

      const vehicle = await Vehiculo.findByPk(id);
      if (!vehicle) {
        return res.status(404).json({
          success: false,
          message: 'Vehículo no encontrado'
        });
      }

      // Validar idMarca si se está actualizando
      if (updates.idMarca !== undefined) {
        const marca = await require('../models').Marca.findByPk(updates.idMarca);
        if (!marca) {
          return res.status(400).json({
            success: false,
            message: 'La marca especificada no existe'
          });
        }
      }

      // Actualizar campos permitidos
      const allowedFields = [
        'idMarca', 'modelo', 'anio', 'precio', 'km', 'stock',
        'color', 'fotos', 'descripcion', 'activo'
      ];

      const updateData = {};
      for (const field of allowedFields) {
        if (updates[field] !== undefined) {
          if (field === 'fotos' && typeof updates[field] === 'string') {
            updateData[field] = JSON.parse(updates[field]);
          } else {
            updateData[field] = updates[field];
          }
        }
      }

      await vehicle.update(updateData);

      res.json({
        success: true,
        message: 'Vehículo actualizado exitosamente',
        vehicle
      });

    } catch (error) {
      console.error('Error actualizando vehículo:', error);
      res.status(500).json({
        success: false,
        message: 'Error del servidor'
      });
    }
  }

  // Búsqueda avanzada de vehículos con filtros mejorados
  async search(req, res) {
    try {
      const {
        marca,
        modelo,
        precioMin,
        precioMax,
        anioMin,
        anioMax,
        kmMin,
        kmMax,
        color,
        sucursalTestdrive,
        vendedor,
        tieneCitas,
        tieneConversaciones,
        sortBy = 'fecha_creacion',
        sortOrder = 'DESC',
        limit = 50,
        offset = 0
      } = req.query;

      // Construir condiciones de búsqueda
      const whereConditions = {
        activo: true
      };

      // Filtro por marca
      if (marca) {
        const marcaRecord = await require('../models').Marca.findOne({
          where: { nombre: { [require('sequelize').Op.iLike]: `%${marca}%` } }
        });
        if (marcaRecord) {
          whereConditions.idMarca = marcaRecord.id;
        }
      }

      // Filtro por modelo
      if (modelo) {
        whereConditions.modelo = { [require('sequelize').Op.iLike]: `%${modelo}%` };
      }

      // Filtros de precio
      if (precioMin || precioMax) {
        whereConditions.precio = {};
        if (precioMin) whereConditions.precio[require('sequelize').Op.gte] = parseFloat(precioMin);
        if (precioMax) whereConditions.precio[require('sequelize').Op.lte] = parseFloat(precioMax);
      }

      // Filtros de año
      if (anioMin || anioMax) {
        whereConditions.anio = {};
        if (anioMin) whereConditions.anio[require('sequelize').Op.gte] = parseInt(anioMin);
        if (anioMax) whereConditions.anio[require('sequelize').Op.lte] = parseInt(anioMax);
      }

      // Filtros de kilometraje
      if (kmMin || kmMax) {
        whereConditions.km = {};
        if (kmMin) whereConditions.km[require('sequelize').Op.gte] = parseInt(kmMin);
        if (kmMax) whereConditions.km[require('sequelize').Op.lte] = parseInt(kmMax);
      }

      // Filtro por color
      if (color) {
        whereConditions.color = { [require('sequelize').Op.iLike]: `%${color}%` };
      }

      // Construir opciones de consulta base
      const queryOptions = {
        where: whereConditions,
        include: [
          {
            model: require('../models').Marca,
            as: 'marca',
            attributes: ['id', 'nombre', 'descripcion']
          }
        ],
        order: [[sortBy, sortOrder.toUpperCase()]],
        limit: parseInt(limit),
        offset: parseInt(offset)
      };

      // Filtros adicionales que requieren joins complejos
      let vehicleIds = null;

      // Filtro por vendedor (vehículos que tienen citas con este vendedor)
      if (vendedor) {
        const { Cita, Vendedor } = require('../models');
        const vendedorRecord = await Vendedor.findOne({
          where: { dni: vendedor },
          include: [{ model: require('../models').Usuario, as: 'usuario' }]
        });

        if (vendedorRecord) {
          const citasVendedor = await Cita.findAll({
            where: { idVendedor: vendedorRecord.id },
            attributes: ['idVehiculo']
          });
          const idsFromVendedor = [...new Set(citasVendedor.map(c => c.idVehiculo))];
          vehicleIds = vehicleIds ? vehicleIds.filter(id => idsFromVendedor.includes(id)) : idsFromVendedor;
        }
      }

      // Filtro por vehículos que tienen citas
      if (tieneCitas === 'true') {
        const { Cita } = require('../models');
        const citas = await Cita.findAll({
          attributes: ['idVehiculo']
        });
        const idsFromCitas = [...new Set(citas.map(c => c.idVehiculo))];
        vehicleIds = vehicleIds ? vehicleIds.filter(id => idsFromCitas.includes(id)) : idsFromCitas;
      }

      // Filtro por vehículos que tienen conversaciones
      if (tieneConversaciones === 'true') {
        const { Conversacion, Cita } = require('../models');
        const conversaciones = await Conversacion.findAll({
          include: [{
            model: Cita,
            as: 'cita',
            attributes: ['idVehiculo']
          }],
          attributes: []
        });
        const idsFromConversaciones = [...new Set(conversaciones.map(c => c.cita?.idVehiculo).filter(id => id))];
        vehicleIds = vehicleIds ? vehicleIds.filter(id => idsFromConversaciones.includes(id)) : idsFromConversaciones;
      }

      // Aplicar filtro de IDs si existen
      if (vehicleIds && vehicleIds.length > 0) {
        queryOptions.where.idVehiculo = { [require('sequelize').Op.in]: vehicleIds };
      } else if (vehicleIds && vehicleIds.length === 0) {
        // Si no hay vehículos que cumplan los criterios, devolver array vacío
        return res.json({
          success: true,
          vehicles: [],
          total: 0,
          filters: req.query
        });
      }

      // Filtro por sucursales con testdrive
      if (sucursalTestdrive === 'true') {
        const { Sucursal, Cita, Vendedor } = require('../models');

        // Obtener sucursales con testdrive
        const sucursalesConTestdrive = await Sucursal.findAll({
          where: { testdrive: true, activa: true },
          attributes: ['id']
        });

        if (sucursalesConTestdrive.length === 0) {
          return res.json({
            success: true,
            vehicles: [],
            message: 'No hay sucursales con servicio de test drive disponible',
            total: 0,
            filters: req.query
          });
        }

        const sucursalIds = sucursalesConTestdrive.map(s => s.id);

        // Obtener vendedores de esas sucursales
        const vendedoresSucursales = await Vendedor.findAll({
          where: {
            idSucursal: { [require('sequelize').Op.in]: sucursalIds },
            activo: true
          },
          attributes: ['id']
        });

        if (vendedoresSucursales.length === 0) {
          return res.json({
            success: true,
            vehicles: [],
            message: 'No hay vendedores activos en sucursales con test drive',
            total: 0,
            filters: req.query
          });
        }

        const vendedorIds = vendedoresSucursales.map(v => v.id);

        // Obtener citas de esos vendedores
        const citasTestdrive = await Cita.findAll({
          where: {
            idVendedor: { [require('sequelize').Op.in]: vendedorIds }
          },
          attributes: ['idVehiculo']
        });

        const vehicleIdsTestdrive = [...new Set(citasTestdrive.map(c => c.idVehiculo))];

        if (vehicleIdsTestdrive.length === 0) {
          return res.json({
            success: true,
            vehicles: [],
            message: 'No hay vehículos disponibles para test drive en este momento',
            total: 0,
            filters: req.query
          });
        }

        // Combinar con otros filtros de IDs
        if (queryOptions.where.idVehiculo) {
          const existingIds = queryOptions.where.idVehiculo[require('sequelize').Op.in];
          queryOptions.where.idVehiculo[require('sequelize').Op.in] =
            existingIds.filter(id => vehicleIdsTestdrive.includes(id));
        } else {
          queryOptions.where.idVehiculo = { [require('sequelize').Op.in]: vehicleIdsTestdrive };
        }
      }

      // Obtener total para paginación
      const totalQuery = { ...queryOptions };
      delete totalQuery.limit;
      delete totalQuery.offset;
      delete totalQuery.order;
      const total = await Vehiculo.count(totalQuery);

      // Obtener vehículos
      const vehicles = await Vehiculo.findAll(queryOptions);

      res.json({
        success: true,
        vehicles,
        total,
        pagination: {
          limit: parseInt(limit),
          offset: parseInt(offset),
          hasMore: (parseInt(offset) + parseInt(limit)) < total
        },
        filters: req.query
      });

    } catch (error) {
      console.error('Error en búsqueda avanzada de vehículos:', error);
      res.status(500).json({
        success: false,
        message: 'Error del servidor'
      });
    }
  }

  // Eliminar vehículo (desactivar)
  async delete(req, res) {
    try {
      const { id } = req.params;

      if (!id) {
        return res.status(400).json({
          success: false,
          message: 'ID de vehículo requerido'
        });
      }

      const vehicle = await Vehiculo.findByPk(id);
      if (!vehicle) {
        return res.status(404).json({
          success: false,
          message: 'Vehículo no encontrado'
        });
      }

      await vehicle.update({ activo: false });

      res.json({
        success: true,
        message: 'Vehículo eliminado exitosamente'
      });

    } catch (error) {
      console.error('Error eliminando vehículo:', error);
      res.status(500).json({
        success: false,
        message: 'Error del servidor'
      });
    }
  }

  // Generar vehículos de ejemplo
  async generateSampleVehicles(req, res) {
    try {
      // Obtener IDs de marcas
      const toyota = await require('../models').Marca.findOne({ where: { nombre: 'Toyota' } });
      const ford = await require('../models').Marca.findOne({ where: { nombre: 'Ford' } });
      const bmw = await require('../models').Marca.findOne({ where: { nombre: 'BMW' } });

      if (!toyota || !ford || !bmw) {
        return res.status(400).json({
          success: false,
          message: 'Marcas no encontradas. Ejecuta los seeders primero.'
        });
      }

      const createdVehicles = [];
      for (const vehicleData of sampleVehicles) {
        const existing = await Vehiculo.findByPk(vehicleData.idVehiculo);
        if (!existing) {
          const vehicle = await Vehiculo.create(vehicleData);
          createdVehicles.push(vehicle);
        }
      }

      res.json({
        success: true,
        message: `Se crearon ${createdVehicles.length} vehículos de ejemplo`,
        vehicles: createdVehicles
      });

    } catch (error) {
      console.error('Error generando vehículos:', error);
      res.status(500).json({
        success: false,
        message: 'Error del servidor'
      });
    }
  }
}

module.exports = new VehiculosController();